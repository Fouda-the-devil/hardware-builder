import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    BarChart,
    Bullets,
    Callout,
    Caption,
    ChoiceRow,
    Closing,
    CopyButton,
    DownloadButton,
    Facts,
    FileButton,
    FileCard,
    Group,
    Header,
    KeySentence,
    LineChart,
    Paragraph,
    Row,
    Rows,
    TextField,
    useLocalState,
} from './ui';
import { BOARDS, BOARD_IDS } from './lib/boards';
import type { BoardId } from './lib/boards';
import { buildPlan } from './lib/plan';
import { PART_COUNT } from './lib/parts';
import { ALLOWED_ORIGINS, callGemini, DEFAULT_AI_KEY, DEFAULT_ENDPOINT, hasAiKey, listModels, NO_KEY_MESSAGE, planFromAi, resetModelCache, revisePlan } from './lib/ai';
import type { AiConfig, AiFailure } from './lib/ai';
import type { Plan } from './lib/plan';
import { checkCode, countFindings } from './lib/checker';
import type { Finding } from './lib/checker';
import { computeEfficiency, createSim, formatHours, POWER_SOURCES } from './lib/sim';
import { assemblySteps, buildAssembly, stepArtSvg } from './lib/assembly';
import { buildRealistic } from './lib/realistic';
import { wifiSnippet } from './lib/wifi';
import { planToText } from './lib/text';
import { powerBudget, shoppingList, singleFileDoc, troubleshooting } from './lib/extras';
import { isIos, isStandalone, useInstallPrompt } from './pwa';

type Tab = 'idea' | 'hardware' | 'code' | 'test' | 'export' | 'settings';

type SavedProject = { id: string; idea: string; boardId: string; at: string };

function readProjects(raw: string): SavedProject[] {
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.idea === 'string') : [];
    } catch {
        return [];
    }
}

const TABS: { id: Tab; label: string }[] = [
    { id: 'idea', label: 'فكرتك' },
    { id: 'hardware', label: 'الهاردوير' },
    { id: 'code', label: 'الكود' },
    { id: 'test', label: 'التيست والكفاءة' },
    { id: 'export', label: 'تصدير الخطة' },
    { id: 'settings', label: 'الإعدادات' },
];

const EXAMPLES: { label: string; text: string }[] = [
    { label: 'ري أوتوماتيك', text: 'ري أوتوماتيك للنبات لما التربة تنشف' },
    { label: 'ري وشاشة وبازر', text: 'ري أوتوماتيك وشاشة LCD وبازر لما الخزان يخلص' },
    { label: 'إنذار غاز', text: 'إنذار غاز يصوّت ويشغّل شفاط لو فيه تسريب' },
    { label: 'باب أوتوماتيك', text: 'باب يفتح لوحده لما حد يقرب منه' },
    { label: 'عدّاد أشخاص', text: 'عدّاد يعد الناس اللي داخلة المحل ويعرض العدد على شاشة' },
    { label: 'إنارة بالحركة', text: 'لمبة تنوّر لما حد يعدي في الطرقة' },
    { label: 'مروحة حسب الحرارة', text: 'مروحة تشتغل لوحدها لما الجو يسخن' },
    { label: 'خزان مياه', text: 'نظام خزان مياه يشتغل المضخة لما المية تقل ويصوّت' },
    { label: 'باب RFID', text: 'باب بكارت RFID يفتح للسيرفو للكارت المسموح' },
    { label: 'ميزان', text: 'ميزان إلكتروني بخلية وزن يعرض الوزن على شاشة' },
    { label: 'إنارة ليلية', text: 'إنارة ليلية تنوّر لوحدها لما الدنيا تظلم' },
];

const BOARD_OPTIONS = BOARD_IDS.map((id) => ({
    value: id,
    label: id === 'uno' ? 'أردوينو أونو' : id === 'nano' ? 'أردوينو نانو' : 'ESP32',
}));

function failureTitle(failure: AiFailure): string {
    if (failure.kind === 'nokey') return 'مفيش مفتاح محفوظ';
    if (failure.kind === 'endpoint') return 'عنوان الـendpoint';
    if (failure.kind === 'auth') return 'المفتاح فيه مشكلة';
    if (failure.kind === 'quota') return 'الحصة خلصت';
    if (failure.kind === 'network') return 'مفيش اتصال';
    if (failure.kind === 'model') return 'الموديل مش متاح';
    return 'الطلب ما نجحش';
}

function AiStatus(props: { config: AiConfig; onOpenSettings: () => void; busy: boolean; error: AiFailure | null }) {
    const { config, onOpenSettings, busy, error } = props;
    return <Group label="مفتاح الذكاء الاصطناعي" heading>
        {hasAiKey(config)
            ? <Paragraph>مفتاحك محفوظ على المتصفح ده، والتوليد بيمر على Gemini بالعنوان والموديل اللي في الإعدادات.</Paragraph>
            : <Paragraph>مفيش مفتاح محفوظ، فالصفحة شغالة بمحرك القواعد. لو حطيت مفتاحك في الإعدادات، Gemini هو اللي يبني الخطة من فكرتك.</Paragraph>}
        <div className="hw-actions">
            <FileButton compact onClick={onOpenSettings}>{hasAiKey(config) ? 'افتح الإعدادات' : 'حط مفتاحك في الإعدادات'}</FileButton>
        </div>
        {busy && <Callout title="بيسأل Gemini" tone="note">الطلب رايح للسيرفر ومستني الرد. ثانية أو اتنين.</Callout>}
        {error && <Callout title={failureTitle(error)} tone="warning">
            {error.message}
            {error.detail && <Caption><span dir="ltr">{error.detail}</span></Caption>}
        </Callout>}
    </Group>;
}

type TestState = { kind: 'idle' | 'busy' | 'ok' | 'fail'; title: string; text: string; detail: string };

function SettingsTab(props: {
    config: AiConfig;
    ready: boolean;
    storageFailed: boolean;
    onEndpoint: (value: string) => void;
    onModel: (value: string) => void;
    onSaveKey: (value: string) => void;
    onClearKey: () => void;
}) {
    const { config, ready, storageFailed, onEndpoint, onModel, onSaveKey, onClearKey } = props;
    const [draft, setDraft] = useState('');
    const [editing, setEditing] = useState(false);
    const [notice, setNotice] = useState('');
    const [test, setTest] = useState<TestState>({ kind: 'idle', title: '', text: '', detail: '' });
    const saved = hasAiKey(config);

    const save = () => {
        const value = draft.trim();
        if (!value || !ready) return;
        onSaveKey(value);
        setDraft('');
        setEditing(false);
        setNotice('المفتاح اتحفظ على المتصفح ده. الخانة بتتفضى بعد الحفظ، والمفتاح مش هيظهر تاني.');
        setTest({ kind: 'idle', title: '', text: '', detail: '' });
    };
    const clear = () => {
        onClearKey();
        setDraft('');
        setEditing(false);
        setNotice('المفتاح اتمسح من المتصفح. الشات والتوليد رجعوا لوضع القواعد.');
        setTest({ kind: 'idle', title: '', text: '', detail: '' });
    };
    const runTest = async () => {
        if (!saved) {
            setTest({ kind: 'fail', title: 'مفيش مفتاح محفوظ', text: NO_KEY_MESSAGE, detail: '' });
            return;
        }
        setTest({ kind: 'busy', title: 'بنجرّب', text: 'بنسأل السيرفر عن الموديلات المتاحة للمفتاح…', detail: '' });
        const outcome = await listModels(config);
        if (outcome.ok) {
            setTest({ kind: 'ok', title: 'الاتصال تمام', text: `المفتاح شايف ${outcome.models.length} موديل متاح للتوليد.`, detail: outcome.models.slice(0, 3).join(' · ') });
        } else {
            setTest({ kind: 'fail', title: failureTitle(outcome.failure), text: outcome.failure.message, detail: outcome.failure.detail });
        }
    };

    return <div className="hw-settings">
        <Group label="إعدادات الذكاء الاصطناعي" heading>
            <Paragraph>الصفحة مش بتيجي بمفتاح مكتوب جواها. حط مفتاحك انت هنا، بيتحفظ على المتصفح ده بس، وبيتبعت للعنوان اللي انت كاتبه تحت. لو مسحته، الصفحة بترجع تشتغل بمحرك القواعد.</Paragraph>
            <TextField label="الـendpoint" value={config.endpoint} onChange={onEndpoint} dir="ltr" title={config.endpoint} placeholder={DEFAULT_ENDPOINT} />
            <Caption>العنوان اللي الطلبات بتروح له. المسموح للصفحة دي: <span dir="ltr">{ALLOWED_ORIGINS.join(', ')}</span></Caption>
            <TextField label="الموديل" value={config.model} onChange={onModel} dir="ltr" placeholder="سيبها فاضية والصفحة تختار" />
            <Caption>اسم الموديل زي <span dir="ltr">gemini-2.5-flash</span>. لو سيبته فاضي، الصفحة بتجيب الموديلات المتاحة للمفتاح بتاعك وتختار منها وقت التوليد.</Caption>

            {saved && !editing ? <div className="hw-keyrow">
                <span className="hw-key-state">مفتاح محفوظ</span>
                <FileButton compact onClick={() => { setEditing(true); setNotice(''); }}>غيّر المفتاح</FileButton>
                <FileButton compact onClick={clear}>امسح المفتاح</FileButton>
            </div> : <div className="hw-keybox">
                <div className="file-control">
                    <label className="file-control-label" htmlFor="hw-key-input">مفتاح Google AI Studio</label>
                    <input
                        id="hw-key-input"
                        className="file-field"
                        type="password"
                        dir="ltr"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="الصق المفتاح هنا"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => { if (event.key === 'Enter') save(); }}
                    />
                </div>
                <div className="hw-actions">
                    <FileButton variant="primary" onClick={save} disabled={!draft.trim() || !ready}>احفظ المفتاح</FileButton>
                    {editing && <FileButton compact onClick={() => { setEditing(false); setDraft(''); }}>إلغاء</FileButton>}
                </div>
                <Caption>الخانة بتتفضى بعد الحفظ، والمفتاح مش بيتعرض تاني. لو عايز تغيّره، اضغط «غيّر المفتاح».</Caption>
            </div>}

            <div className="hw-actions">
                <FileButton compact onClick={() => { void runTest(); }} disabled={test.kind === 'busy'}>{test.kind === 'busy' ? 'بيجرّب…' : 'جرّب الاتصال'}</FileButton>
            </div>
            {test.kind === 'ok' && <Callout title={test.title} tone="note">
                {test.text}
                {test.detail && <Caption><span dir="ltr">{test.detail}</span></Caption>}
            </Callout>}
            {test.kind === 'fail' && <Callout title={test.title} tone="warning">
                {test.text}
                {test.detail && <Caption><span dir="ltr">{test.detail}</span></Caption>}
            </Callout>}
            {notice && <Callout title="تم" tone="note">{notice}</Callout>}
            {storageFailed && <Caption>المتصفح مش بيسمح بحفظ الإعدادات دلوقتي، فالتغييرات دي شغالة طول ما الصفحة مفتوحة بس.</Caption>}
        </Group>

        <Group label="إزاي تجيب مفتاح" heading>
            <Paragraph>افتح <a className="hw-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>، اعمل مفتاح مجاني، انسخه، والصقه فوق واضغط «احفظ المفتاح».</Paragraph>
            <Bullets items={[
                'المفتاح بيتحفظ في تخزين المتصفح بتاعك، مش في الصفحة.',
                'لو مسحت بيانات المتصفح أو فتحت الصفحة من جهاز تاني، هتحتاج تلصقه تاني.',
                'المفتاح بيتبعت للـendpoint اللي انت كاتبه بس، ومش بيتبعت لأي خدمة تانية.',
                'أي حد معاه المفتاح يقدر يستخدمه، فمتشاركوش مع حد.',
            ]} />
        </Group>

        <Callout title="المفتاح مش جزء من الكود" tone="note">
            مفيش مفتاح مكتوب في ملفات المشروع ولا في الريبو على GitHub. المفتاح بيتحفظ في تخزين المتصفح على الجهاز ده بس، ولو مسحته الصفحة بترجع تشتغل بمحرك القواعد من غير أي ذكاء اصطناعي.
        </Callout>
    </div>;
}

function IdeaTab(props: {
    idea: string;
    onIdea: (value: string) => void;
    boardId: string;
    onBoard: (value: string) => void;
    onGenerate: (text: string, board: BoardId) => void;
    config: AiConfig;
    onOpenSettings: () => void;
    aiBusy: boolean;
    aiError: AiFailure | null;
    projects: SavedProject[];
    onSaveProject: () => void;
    onLoadProject: (item: SavedProject) => void;
    onDeleteProject: (id: string) => void;
}) {
    const { idea, onIdea, boardId, onBoard, onGenerate, config, onOpenSettings, aiBusy, aiError, projects, onSaveProject, onLoadProject, onDeleteProject } = props;
    return <>
        <Group label="ابدأ" heading>
            <Paragraph>اكتب فكرتك بالحرف زي ما انت عايزها، اختار البورد، واضغط ولّد. المحرك هيبني المكونات والتوصيلات والكود من كلامك انت، مش من قالب جاهز.</Paragraph>
            <TextField label="فكرتك" value={idea} onChange={onIdea} />
            <ChoiceRow label="البورد" options={BOARD_OPTIONS} value={boardId} onChange={onBoard} />
            <div className="hw-actions">
                <FileButton variant="primary" onClick={() => onGenerate(idea, boardId as BoardId)} disabled={!idea.trim() || aiBusy}>{aiBusy ? 'بيولّد…' : 'ولّد الخطة'}</FileButton>
            </div>
        </Group>
        <AiStatus config={config} onOpenSettings={onOpenSettings} busy={aiBusy} error={aiError} />
        <Group label="أمثلة للتجربة السريعة" heading>
            <div className="hw-chips">
                {EXAMPLES.map((example) => (
                    <FileButton key={example.label} compact onClick={() => { onIdea(example.text); }} disabled={aiBusy}>
                        {example.label}
                    </FileButton>
                ))}
            </div>
            <Caption>الضغط على مثال بيحط جمله في خانة فكرتك بس. تقدر تعدّلها أو تكتب غيرها.</Caption>
        </Group>
        <Group label="مشاريعي المحفوظة" heading>
            <Paragraph>احفظ المشروع الحالي وارجع له بعدين من نفس المتصفح.</Paragraph>
            <div className="hw-actions">
                <FileButton compact onClick={onSaveProject} disabled={!idea.trim()}>احفظ المشروع الحالي</FileButton>
            </div>
            {projects.length === 0 && <Caption>مفيش مشاريع محفوظة لسه.</Caption>}
            <div className="hw-projects">
                {projects.map((item) => <div className="hw-project" key={item.id}>
                    <div className="hw-project-text">
                        <bdi>{item.idea}</bdi>
                        <small>{item.at} · {BOARDS[(item.boardId as BoardId)]?.name || item.boardId}</small>
                    </div>
                    <div className="hw-project-actions">
                        <FileButton compact onClick={() => onLoadProject(item)}>افتح</FileButton>
                        <FileButton compact onClick={() => onDeleteProject(item.id)}>امسح</FileButton>
                    </div>
                </div>)}
            </div>
            <Caption>الحفظ على المتصفح اللي انت فاتح منه الصفحة بس. لو مسحت بيانات المتصفح أو فتحت الصفحة من جهاز تاني، المشاريع مش هتكون موجودة.</Caption>
        </Group>
        <Callout title="إيه اللي بيشتغل من غير مفتاح" tone="note">
            من غير مفتاح، الصفحة بتشتغل بمحرك قواعد مكتوب بإيد: بيقرا كلمات من وصفك ويجمّع المكونات من مكتبة {PART_COUNT} مكوّن. ده مش ذكاء اصطناعي، وبيتقال قدام الخطة. لما تحط مفتاح، Gemini هو اللي يبني الخطة من الفكرة كاملة.
        </Callout>
    </>;
}

function EmptyPlan({ onStart }: { onStart: () => void }) {
    return <Group label="مفيش مشروع لسه" heading>
        <Paragraph>اكتب فكرتك الأول عشان تطلع الخطة والمكونات والكود.</Paragraph>
        <div className="hw-actions"><FileButton variant="primary" onClick={onStart}>ابدأ من الفكرة</FileButton></div>
    </Group>;
}

function FlowDiagram({ plan }: { plan: Plan }) {
    const byPart = new Map<string, { name: string; isInput: boolean }>();
    for (const row of plan.signalRows) {
        const entry = byPart.get(row.partKey) || { name: row.partName, isInput: false };
        if (row.kind.startsWith('دخل')) entry.isInput = true;
        byPart.set(row.partKey, entry);
    }
    const nodes = Array.from(byPart.values());
    const inputs = nodes.filter((node) => node.isInput).map((node) => node.name);
    const outputs = nodes.filter((node) => !node.isInput).map((node) => node.name);
    const arrow = <><span className="hw-arrow hw-arrow-h" aria-hidden="true">←</span><span className="hw-arrow hw-arrow-v" aria-hidden="true">↓</span></>;
    return <div className="hw-flow">
        <div className="hw-flow-side">
            <span className="hw-flow-cap">دخل</span>
            {inputs.length ? inputs.map((name) => <span key={name} className="hw-node">{name}</span>) : <span className="hw-node">مفيش دخل</span>}
        </div>
        {arrow}
        <div className="hw-board">
            <strong>{plan.board.name}</strong>
            <small>{plan.board.logic}</small>
        </div>
        {arrow}
        <div className="hw-flow-side">
            <span className="hw-flow-cap">خرج</span>
            {outputs.length ? outputs.map((name) => <span key={name} className="hw-node">{name}</span>) : <span className="hw-node">مفيش خرج</span>}
        </div>
    </div>;
}

function AssemblyView({ plan }: { plan: Plan }) {
    const drawing = buildAssembly(plan);
    return <div className="hw-assembly" dangerouslySetInnerHTML={{ __html: drawing.svg }} />;
}

function AssemblySteps({ plan }: { plan: Plan }) {
    const steps = assemblySteps(plan);
    return <ol className="hw-steps">
        {steps.map((step) => <li key={step.n} className="hw-step">
            <span className="hw-step-art" dangerouslySetInnerHTML={{ __html: stepArtSvg(step.art) }} />
            <span className="hw-step-body">
                <strong className="hw-step-title">{step.n}. {step.title}</strong>
                <span className="hw-step-detail">{step.detail}</span>
            </span>
        </li>)}
    </ol>;
}

function RealisticView({ plan }: { plan: Plan }) {
    const [active, setActive] = useState('');
    const [zoom, setZoom] = useState(1);
    const [pos, setPos] = useState({ x: 0, y: 0 });
    const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
    const pinch = useRef<{ dist: number; zoom: number } | null>(null);
    const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
    const svg = useMemo(() => buildRealistic(plan, active).svg, [plan, active]);

    const down = (event: React.PointerEvent<HTMLDivElement>) => {
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.current.size === 2) {
            const [a, b] = Array.from(pointers.current.values());
            pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
        } else {
            drag.current = { x: event.clientX, y: event.clientY, px: pos.x, py: pos.y };
        }
    };
    const move = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!pointers.current.has(event.pointerId)) return;
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinch.current && pointers.current.size === 2) {
            const [a, b] = Array.from(pointers.current.values());
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            setZoom(Math.min(3.2, Math.max(1, (pinch.current.zoom * dist) / pinch.current.dist)));
            return;
        }
        if (drag.current) {
            setPos({ x: drag.current.px + (event.clientX - drag.current.x), y: drag.current.py + (event.clientY - drag.current.y) });
        }
    };
    const up = (event: React.PointerEvent<HTMLDivElement>) => {
        pointers.current.delete(event.pointerId);
        if (pointers.current.size < 2) pinch.current = null;
        if (pointers.current.size === 0) drag.current = null;
    };
    const tap = (event: React.MouseEvent<HTMLDivElement>) => {
        const target = (event.target as Element).closest('[data-part]');
        const key = target ? target.getAttribute('data-part') || '' : '';
        if (!key || key === '__board') { setActive(''); return; }
        setActive((current) => (current === key ? '' : key));
    };

    return <div className="hw-real">
        <div className="hw-real-tools">
            <FileButton compact onClick={() => setZoom((z) => Math.min(3.2, z + 0.3))}>تكبير +</FileButton>
            <FileButton compact onClick={() => setZoom((z) => Math.max(1, z - 0.3))}>تصغير −</FileButton>
            <FileButton compact onClick={() => { setZoom(1); setPos({ x: 0, y: 0 }); setActive(''); }}>رجّع</FileButton>
        </div>
        <div
            className="hw-real-stage"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onClick={tap}
            style={{ touchAction: 'none' }}
        >
            <div className="hw-real-inner" style={{ transform: 'translate(' + pos.x + 'px,' + pos.y + 'px) scale(' + zoom + ')' }} dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
        <Caption>اضغط على أي مكوّن عشان توصيلاته تنوّر لوحدها. الزوم بالزرار أو بإصبعين، والتحريك بالسحب.</Caption>
    </div>;
}

function AssemblySection({ plan }: { plan: Plan }) {
    const [mode, setMode] = useState<'real' | 'schema'>('real');
    return <Group label="شكل التركيب" heading>
        <ChoiceRow
            label="طريقة العرض"
            options={[{ value: 'real', label: 'تركيب واقعي' }, { value: 'schema', label: 'سكيماتيك' }]}
            value={mode}
            onChange={(value) => setMode(value as 'real' | 'schema')}
        />
        {mode === 'real' ? <RealisticView plan={plan} /> : <AssemblyView plan={plan} />}
        <Caption>
            {mode === 'real'
                ? 'الرسمة دي شكل تقريبي للقطع وهي متركّبة: البورد والبريدبورد والمكونات بأسلاكها. مش صورة فوتوغرافية ولا موديل ثلاثي الأبعاد، والأشكال مبسّطة.'
                : 'السكيماتيك: البورد والبِنات والمكوّنات كبلوكات، وكل سلك من بِن لمكوّن. أدق للمراجعة، والواقعية أوضح للعين.'}
        </Caption>
    </Group>;
}

function ChangeChat({ plan, config, onRevised, onOpenSettings }: { plan: Plan; config: AiConfig; onRevised: (next: Plan, idea: string) => void; onOpenSettings: () => void }) {
    const [change, setChange] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState('');
    const saved = hasAiKey(config);

    const apply = async () => {
        const text = change.trim();
        if (!text || busy) return;
        setError('');
        setDone('');
        if (!saved) {
            setError(NO_KEY_MESSAGE);
            return;
        }
        setBusy(true);
        const outcome = await revisePlan(config, plan, text);
        setBusy(false);
        if (!outcome.ok) {
            setError(outcome.failure.message);
            return;
        }
        const nextIdea = (plan.idea ? plan.idea + ' — ' : '') + text;
        onRevised(planFromAi(nextIdea, plan.board.id, outcome.result, outcome.model), nextIdea);
        setChange('');
        setDone('الخطة اتحدثت بـ ' + outcome.model + '. راجع الرسمة والكود تاني.');
    };

    return <Group label="عدّل المشروع بالكلام" heading>
        <Paragraph>اكتب التعديل اللي عايزه زي «ضيف بازر لما الباب يتفتح» أو «شيل الشاشة». الخطة والرسمة والكود بيتحدثوا كلهم.</Paragraph>
        {!saved && <Callout title="الشات محتاج مفتاح" tone="warning">
            {NO_KEY_MESSAGE}
            <div className="hw-actions"><FileButton compact onClick={onOpenSettings}>افتح الإعدادات</FileButton></div>
        </Callout>}
        <TextField label="التعديل المطلوب" value={change} onChange={setChange} />
        <div className="hw-actions">
            <FileButton variant="primary" onClick={() => { void apply(); }} disabled={!change.trim() || busy}>{busy ? 'بيعدّل…' : 'نفّذ التعديل'}</FileButton>
        </div>
        {error && <Callout title="التعديل ما تمش" tone="warning">{error}</Callout>}
        {done && <Callout title="تم" tone="note">{done}</Callout>}
        <Caption>التعديل بيمر على الـendpoint اللي في الإعدادات بمفتاحك انت، فمحتاج مفتاح واتصال. من غير مفتاح، عدّل الفكرة نفسها وولّد من جديد.</Caption>
    </Group>;
}

function HardwareTab({ plan, stale, onRegenerate, config, onRevised, onOpenSettings }: { plan: Plan; stale: boolean; onRegenerate: () => void; config: AiConfig; onRevised: (next: Plan, idea: string) => void; onOpenSettings: () => void }) {
    return <>
        <KeySentence>{plan.summary}</KeySentence>
        {plan.source === 'ai' ? (
            <Caption>الخطة دي مولّدة بـ Gemini ({plan.model}) من الفكرة اللي كتبتها، والمكونات مقبولة من مكتبة الموقع بس.</Caption>
        ) : (
            <Callout title="وضع القواعد — من غير مفتاح" tone="note">
                الخطة دي من محرك القواعد اللي بيطابق كلمات مفتاحية، مش من موديل ذكاء اصطناعي. لو عايز Gemini يبني الفكرة زي ما كتبتها، حط مفتاحك في تبويب «فكرتك».
            </Callout>
        )}
        {plan.features.length > 0 && <div className="hw-understood">
            <span className="hw-understood-cap">فهمت من كلامك:</span>
            {plan.features.map((feature) => <span key={feature.id} className="hw-chip-item">{feature.label}</span>)}
        </div>}
        {stale && <Callout title="الفكرة أو البورد اتغيروا" tone="warning">
            الخطة المعروضة من الفكرة القديمة. اضغط تحديث عشان تتبني من جديد.
            <div className="hw-actions"><FileButton compact onClick={onRegenerate}>حدّث الخطة</FileButton></div>
        </Callout>}
        <Group label="ملخص" heading>
            <Facts items={[
                { label: 'المشروع', value: plan.title },
                { label: 'البورد', value: plan.board.name },
                { label: 'المكونات', value: `${plan.parts.length} مكوّن` },
                { label: 'التكلفة التقديرية', value: `${plan.cost} ج.م` },
                { label: 'التيار وقت التشغيل', value: `${plan.currentActive} مللي أمبير` },
                { label: 'درجة التعقيد', value: plan.complexity.label },
            ]} />
        </Group>
        <Group label="البلوك دايجرم" heading>
            <FlowDiagram plan={plan} />
            <Caption>الدخل على اليمين، البورد في النص، والخرج على الشمال.</Caption>
        </Group>
        <AssemblySection plan={plan} />
        <Group label="خطوات التركيب خطوة خطوة" heading>
            <AssemblySteps plan={plan} />
        </Group>
        <Group label="المكونات قطعة قطعة" heading>
            <Rows>
                {plan.parts.map((line, index) => (
                    <Row
                        key={line.part.key + index}
                        number={index + 1}
                        name={`${line.part.ar} × ${line.qty}`}
                        detail={`${line.role} · ${line.part.v} · ${line.part.iMa} مللي أمبير${line.part.note ? ' · ' + line.part.note : ''}`}
                        value={`${line.part.price * line.qty} ج.م`}
                        valueKnown
                    />
                ))}
            </Rows>
            <Caption>البورد نفسه داخل في التكلفة. الأسعار تقديرية للسوق المصري في ديسمبر ٢٠٢٦، من غير شحن.</Caption>
        </Group>
        <Group label="القراءات والقرارات" heading>
            <Rows>
                {plan.readings.map((reading, index) => (
                    <Row
                        key={'r' + reading.key}
                        number={index + 1}
                        name={reading.label}
                        detail={`من ${reading.min} لـ${reading.max} ${reading.unit}`}
                        value="قراءة"
                    />
                ))}
                {plan.rules.map((rule) => {
                    const sensor = plan.readings.find((reading) => reading.key === rule.sensorKey);
                    return (
                        <Row
                            key={'q' + rule.key}
                            name={rule.label}
                            detail={`${rule.on} لما ${sensor ? sensor.label : rule.sensorKey} ${rule.op === '>' ? 'تعدّي' : 'تقل عن'} ${rule.threshold}`}
                            value="قرار"
                        />
                    );
                })}
            </Rows>
            <Caption>كل قرار مبني على قراءة واحدة بحد واضح. الهايستيريسيس (فرق بسيط بين التشغيل والإيقاف) موجود في الكود عشان المخرج ميرفّش.</Caption>
        </Group>
        <Group label="الإشارات" heading>
            <Rows>
                {plan.signalRows.map((row, index) => (
                    <Row
                        key={'s' + index}
                        name={row.boardPin}
                        detail={`${row.partName} · طرف ${row.partPin}${row.note ? ' · ' + row.note : ''}`}
                        value={row.kind}
                    />
                ))}
            </Rows>
        </Group>
        <Group label="التغذية والأرضي" heading>
            <Rows>
                {plan.powerRows.map((row, index) => (
                    <Row key={'p' + index} name={row.boardPin} detail={`${row.partName} · طرف ${row.partPin}${row.note ? ' · ' + row.note : ''}`} value={row.kind} />
                ))}
            </Rows>
            <Caption>كل المكونات لازم تشترك في الأرضي مع البورد، حتى لو بتتغذى من مصدر منفصل.</Caption>
        </Group>
        {(plan.warnings.length > 0 || plan.notes.length > 0) && <Group label="تحذيرات وملاحظات" heading>
            {plan.warnings.length > 0 && <Callout title="خد بالك" tone="warning">
                <Bullets items={plan.warnings} />
            </Callout>}
            {plan.notes.length > 0 && <Bullets items={plan.notes} />}
        </Group>}
        <ChangeChat plan={plan} config={config} onRevised={onRevised} onOpenSettings={onOpenSettings} />
        <Group label="افتراضات وحدود" heading>
            <Bullets items={plan.assumptions} />
        </Group>
    </>;
}

const LEVEL_LABEL: Record<Finding['level'], string> = { error: 'خطأ', warn: 'تحذير', ok: 'تمام' };

function Findings({ items }: { items: Finding[] }) {
    const counts = countFindings(items);
    return <>
        <Facts items={[
            { label: 'أخطاء', value: String(counts.errors) },
            { label: 'تحذيرات', value: String(counts.warns) },
        ]} />
        <ul className="hw-findings">
            {items.map((finding, index) => (
                <li key={index} className={`hw-finding is-${finding.level}`}>
                    <span className="hw-badge">{LEVEL_LABEL[finding.level]}</span>{' '}
                    <strong>{finding.title}</strong>
                    <p>{finding.detail}</p>
                </li>
            ))}
        </ul>
    </>;
}

function CodeTab(props: {
    plan: Plan;
    code: string;
    onCode: (value: string) => void;
    findings: Finding[] | null;
    onFindings: (items: Finding[] | null) => void;
}) {
    const { plan, code, onCode, findings, onFindings } = props;
    return <>
        <Group label="الكود المولّد" heading>
            <Paragraph>الكود ده مبني على نفس أرقام البِنات اللي فوق. غيّر الحدود في أول الكود قبل الرفع.</Paragraph>
            <pre className="hw-code" dir="ltr">{plan.code}</pre>
            <div className="hw-actions">
                <CopyButton text={plan.code} label="انسخ الكود" />
                <FileButton compact onClick={() => { onCode(plan.code); onFindings(checkCode(plan.code, plan.board)); }}>افحص الكود المولّد</FileButton>
            </div>
            {plan.libraries.length > 0 && <>
                <Caption>مكتبات لازم تكون متسطّبة</Caption>
                <pre className="hw-code is-log" dir="ltr">{plan.libraries.join('\n')}</pre>
            </>}
        </Group>
        {plan.board.id === 'esp32' && (() => {
            const wifi = wifiSnippet(plan);
            return <Group label="التحكم من الموبايل (واي فاي)" heading>
                <Paragraph>ESP32 فيه واي فاي مدمج، فتقدر تشغّل وتطفي الحمل من متصفح الموبايل على نفس الشبكة، من غير أي إضافة.</Paragraph>
                <pre className="hw-code" dir="ltr">{wifi.code}</pre>
                <div className="hw-actions">
                    <CopyButton text={wifi.code} label="انسخ كود الواي فاي" compact />
                </div>
                <Caption>{wifi.note}</Caption>
                <Bullets items={wifi.steps} />
                <Callout title="حدود" tone="note">الكود ده متولّد من خطة المشروع، ومتظبطش على ESP32 حقيقي هنا. التحكم شغال على نفس شبكة الواي فاي بس (٢.٤ جيجا)؛ من بره الشبكة محتاج إعداد راوتر أو خدمة سحابية.</Callout>
            </Group>;
        })()}
        <Group label="كودك" heading>
            <Paragraph>لو معاك كود جاهز، الزقه هنا وافحصه. الفحص بيدوّر على تعارض البِنات، pinMode ناقص، ومكتبة مش متعرّفة.</Paragraph>
            <textarea
                className="hw-textarea"
                dir="ltr"
                spellCheck={false}
                value={code}
                onChange={(event) => onCode(event.target.value)}
                placeholder="void setup() { ... }"
                rows={10}
            />
            <div className="hw-actions">
                <FileButton variant="primary" onClick={() => onFindings(checkCode(code, plan.board))} disabled={!code.trim()}>افحص الكود</FileButton>
                <FileButton compact onClick={() => { onCode(''); onFindings(null); }}>امسح</FileButton>
            </div>
            {findings && findings.length > 0 && <Findings items={findings} />}
            {findings && findings.length === 0 && <Caption>مفيش كود للفحص. الزق كودك الأول.</Caption>}
        </Group>
        <Callout title="الفحص نصّي، مش مترجم" tone="note">
            الفحص بيقرا الكود بقواعد ثابتة على البورد المختار. بيمسك تعارض البِنات والمكتبات الناقصة، لكنه مش بديل عن التجميع في Arduino IDE.
        </Callout>
    </>;
}

function TestTab({ plan, source, onSource }: { plan: Plan; source: string; onSource: (value: string) => void }) {
    const [running, setRunning] = useState(false);
    const [points, setPoints] = useState<{ x: number; label: string; value: number; valueLabel: string }[]>([]);
    const [lines, setLines] = useState<string[]>([]);
    const [states, setStates] = useState<Record<string, boolean>>({});
    const [values, setValues] = useState<Record<string, number>>({});
    const runner = useRef(createSim(plan));

    useEffect(() => {
        runner.current = createSim(plan);
        setPoints([]);
        setLines([]);
        setStates({});
        setValues({});
        setRunning(false);
    }, [plan]);

    useEffect(() => {
        if (!running) return;
        const id = setInterval(() => {
            const step = runner.current.tick();
            setPoints((previous) => {
                const nextX = previous.length ? previous[previous.length - 1].x + 1 : 1;
                const next = [...previous, { x: nextX, label: String(nextX), value: step.primary.value, valueLabel: `${step.primary.value} ${step.primary.unit}` }];
                return next.slice(-30);
            });
            setLines((previous) => [...previous, step.line].slice(-12));
            setStates(step.on);
            setValues(step.values);
        }, 900);
        return () => clearInterval(id);
    }, [running, plan]);

    const eff = computeEfficiency(plan, source);
    const first = plan.readings[0];
    const chart = points.length > 1 && first ? <LineChart
        label={`${first.label} (${first.unit})`}
        xName="خطوة"
        data={points}
        range={[first.min, first.max]}
    /> : <Caption>شغّل المحاكاة شوية عشان يظهر المنحنى.</Caption>;

    const currentData = plan.parts
        .filter((line) => line.part.iMa > 0)
        .map((line) => ({ label: line.part.en, value: line.part.iMa * line.qty, valueLabel: `${line.part.iMa * line.qty} مللي` }));

    return <>
        <Group label="المحاكاة" heading>
            <Paragraph>المحاكاة بتحرّك كل حساس على حدة وبتطبّق نفس القرارات اللي في الكود. مش قراءة من هاردوير حقيقي.</Paragraph>
            {plan.readings.length === 0 && <Callout title="المحاكاة مش متاحة للفكرة دي" tone="note">{plan.simNote || 'مفيش قراءات معروفة في الخطة دي، فمفيش حاجة تتحاكي.'}</Callout>}
            {plan.readings.length > 0 && plan.simNote && <Callout title="ملاحظة على المحاكاة" tone="note">{plan.simNote}</Callout>}
            <div className="hw-actions">
                <FileButton variant={running ? 'secondary' : 'primary'} onClick={() => setRunning(!running)} disabled={plan.readings.length === 0}>{running ? 'وقف' : 'شغّل المحاكاة'}</FileButton>
                <FileButton compact onClick={() => { runner.current = createSim(plan); setPoints([]); setLines([]); setStates({}); setValues({}); }}>تصفير</FileButton>
            </div>
            <Rows>
                {plan.readings.map((reading) => (
                    <Row
                        key={reading.key}
                        name={reading.label}
                        detail={reading.unit === 'من ١٠٢٤' ? 'قيمة خام' : reading.unit}
                        value={values[reading.key] === undefined ? '—' : `${values[reading.key]}`}
                    />
                ))}
            </Rows>
            <Rows>
                {plan.rules.map((rule) => (
                    <Row
                        key={rule.key}
                        name={rule.label}
                        detail={states[rule.key] ? rule.on : rule.off}
                        value={states[rule.key] ? 'ON' : 'OFF'}
                        valueKnown={Boolean(states[rule.key])}
                    />
                ))}
            </Rows>
            <div dir="ltr">{chart}</div>
            <pre className="hw-code is-log" dir="ltr">{lines.length ? lines.join('\n') : 'السيريال مونيتور فاضي.'}</pre>
            <Caption>المحاكاة بتشتغل كل ٠.٩ ثانية، والمنحنى بيوري آخر ٣٠ خطوة لأول قراءة في المشروع.</Caption>
        </Group>
        <Group label="حساب الكهرباء" heading>
            {(() => {
                const budget = powerBudget(plan);
                return <>
                    <Callout title={budget.title} tone={budget.level === 'ok' ? 'note' : 'warning'}>{budget.detail}</Callout>
                    <Facts items={[
                        { label: 'حمل المكونات', value: `${budget.total} مللي أمبير` },
                        { label: 'البورد نفسه', value: `${budget.boardOwn} مللي أمبير` },
                        { label: 'الحد الآمن للحمل', value: `${budget.limit} مللي أمبير` },
                        { label: 'الفاضي', value: budget.headroom < 0 ? `ناقص ${Math.abs(budget.headroom)} مللي أمبير` : `${budget.headroom} مللي أمبير` },
                    ]} />
                </>;
            })()}
            <Caption>الحد الآمن محسوب من قدرة منظم البورد ناقص استهلاكه هو وهامش أمان. دي أرقام داتاشيت، مش قياس.</Caption>
        </Group>
        <Group label="تقرير الكفاءة" heading>
            <ChoiceRow label="التغذية" options={POWER_SOURCES.map((s) => ({ value: s.value, label: s.label }))} value={source} onChange={onSource} />
            <Facts items={[
                { label: 'التيار وقت التشغيل', value: `${plan.currentActive} مللي أمبير` },
                { label: 'التيار وقت السكون', value: `${plan.currentIdle} مللي أمبير` },
                { label: 'مدة التشغيل المتوقعة', value: eff.plugIn ? 'على الكهرباء' : formatHours(eff.activeHours) },
                { label: 'مدة السكون المتوقعة', value: eff.plugIn ? 'على الكهرباء' : formatHours(eff.idleHours) },
                { label: 'التكلفة التقديرية', value: `${plan.cost} ج.م` },
                { label: 'درجة التعقيد', value: `${plan.complexity.label} (${plan.complexity.score} نقطة)` },
            ]} />
            <Caption>
                {eff.plugIn
                    ? 'المشروع متوصل بالكهرباء، فحساب البطارية مش منطبق.'
                    : `حساب العمر على ${eff.batteryLabel} بيفترض ٨٠٪ من السعة الفعلية. التيار الكلي مجموع تيار كل مكون وقت ما يكون شغال.`}
            </Caption>
            <div dir="ltr"><BarChart label="Current per part (mA)" data={currentData} /></div>
            <Bullets items={plan.complexity.reasons} />
        </Group>
        <Group label="حل المشاكل" heading>
            <Paragraph>أعراض شائعة وحاجات تتأكد منها. القايمة دي مبنية على المكونات اللي في خطتك، مش تجربة على مشروعك.</Paragraph>
            {troubleshooting(plan).map((item) => <div className="hw-trouble" key={item.symptom}>
                <b>{item.symptom}</b>
                <Bullets items={item.checks} />
            </div>)}
        </Group>
        <Callout title="إيه اللي لسه تقديري" tone="note">
            الأرقام دي من داتاشيت المكونات، مش قياس على مشروعك. أول قياس حقيقي بتحتاجه لما توصّل المكونات وتقيس بالملتيميتر.
        </Callout>
    </>;
}

function ExportTab({ plan, source }: { plan: Plan; source: string }) {
    const eff = computeEfficiency(plan, source);
    const text = planToText(plan, eff);
    const shop = shoppingList(plan);
    const whole = singleFileDoc(plan, eff);
    return <>
        <Group label="قايمة الشراء" heading>
            <Paragraph>كل اللي هتجيبه في مكان واحد. الأسعار تقديرية بالجنيه المصري، مش أسعار متاجر ومفيش لينكات شراء.</Paragraph>
            <Rows>
                {shop.rows.map((row) => <Row key={row.name + row.en} name={row.name} detail={`× ${row.qty} — ${row.unit} ج.م للواحد`} value={`${row.total} ج.م`} />)}
                <Row name="الإجمالي التقديري" detail="سعر تقديري" value={`${shop.total} ج.م`} />
            </Rows>
            <Caption>الأسعار تقديرية من داتاشيت السوق المحلي وبتتغير من محل لمحل. راجعها قبل ما تشتري.</Caption>
            <div className="hw-actions">
                <CopyButton text={shop.rows.map((row) => `${row.name} × ${row.qty} — ${row.unit} ج.م = ${row.total} ج.م`).join('\n') + `\nالإجمالي التقديري: ${shop.total} ج.م`} label="انسخ القايمة" compact />
            </div>
        </Group>
        <Group label="المشروع في ملف واحد" heading>
            <Paragraph>كل حاجة في نص واحد: الخطة، قايمة الشراء، الكهرباء، خطوات التركيب، حل المشاكل، الكود، وكود الرسمة SVG.</Paragraph>
            <div className="hw-actions">
                <DownloadButton text={whole} filename="hardware-builder-plan.txt" label="نزّل المشروع كله" variant="primary" compact={false} />
                <CopyButton text={whole} label="انسخ المشروع كله" compact={false} />
            </div>
            <Caption>التنزيل بيحط الملف في مجلد التنزيلات على الجهاز. لو المتصفح منع التنزيل، انسخ النص والصقه في ملف نصي.</Caption>
        </Group>
        <Group label="خطة المشروع كاملة" heading>
            <Paragraph>الخطة كلها في نص واحد: المكونات، التوصيلات، الكود، والكفاءة. انسخها وحدها في أي ملف أو رسالة.</Paragraph>
            <div className="hw-actions">
                <CopyButton text={text} label="انسخ الخطة" variant="primary" compact={false} />
            </div>
            <pre className="hw-doc" dir="rtl">{text}</pre>
        </Group>
        <Group label="رسمة التركيب" heading>
            <Paragraph>الرسمة كملف SVG: تفتح في أي متصفح أو تحطها في مستند، وتفضل واضحة في أي مقاس.</Paragraph>
            <div className="hw-actions">
                <DownloadButton text={buildAssembly(plan).svg} filename="hardware-builder-assembly.svg" mime="image/svg+xml;charset=utf-8" label="نزّل الرسمة SVG" compact />
                <CopyButton text={buildAssembly(plan).svg} label="انسخ الرسمة SVG" compact />
            </div>
            <Caption>ملف SVG بيفتح في أي متصفح أو بيتحط في مستند، وبيفضل واضح في أي مقاس. لو عايز PDF، افتح ملف الـSVG واطبعه كـPDF من المتصفح.</Caption>
        </Group>
    </>;
}

function InstallBar() {
    const { canInstall, install } = useInstallPrompt();
    if (isStandalone()) return null;
    if (canInstall) {
        return <Callout title="ثبّت التطبيق على الموبايل" tone="note">
            التطبيق بيتثبت على الشاشة الرئيسية ويفتح ملء الشاشة، وبيفضل شغال من غير نت بعد أول فتح.
            <div className="hw-actions"><FileButton compact onClick={install}>ثبّت التطبيق</FileButton></div>
        </Callout>;
    }
    if (isIos()) {
        return <Callout title="ثبّت التطبيق على الآيفون" tone="note">
            من سفاري: اضغط زر المشاركة، وبعدين «إضافة إلى الشاشة الرئيسية».
        </Callout>;
    }
    return null;
}

export function App() {
    const [tab, setTab] = useState<Tab>('idea');
    const [idea, setIdea, savedIdea] = useLocalState('hw.idea.v1', '');
    const [boardId, setBoardId, savedBoard] = useLocalState('hw.board.v1', 'uno');
    const [source, setSource, savedSource] = useLocalState('hw.power.v1', 'bank10k');
    const [plan, setPlan] = useState<Plan | null>(null);
    const [customCode, setCustomCode] = useState('');
    const [findings, setFindings] = useState<Finding[] | null>(null);
    const [endpoint, setEndpoint, savedEndpoint] = useLocalState('hw.ai.endpoint.v1', DEFAULT_ENDPOINT);
    const [model, setModel, savedModel] = useLocalState('hw.ai.model.v1', '');
    const [key, setKey, savedKey] = useLocalState('hw.ai.key.v1', '');
    const config = useMemo<AiConfig>(() => ({ endpoint, model, key: key.trim() || DEFAULT_AI_KEY }), [endpoint, model, key]);
    const storageFailed = [savedEndpoint, savedModel, savedKey].some((item) => Boolean(item.ready) && item.status !== 'saved' && item.status !== 'saving');
    const [projectsRaw, setProjectsRaw] = useLocalState('hw.projects.v1', '[]');
    const projects = useMemo(() => readProjects(projectsRaw), [projectsRaw]);
    const saveProject = () => {
        const text = idea.trim();
        if (!text) return;
        const entry: SavedProject = {
            id: String(Date.now()),
            idea: text,
            boardId,
            at: new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }),
        };
        const next = [entry, ...projects.filter((item) => item.idea !== text || item.boardId !== boardId)].slice(0, 12);
        setProjectsRaw(JSON.stringify(next));
    };
    const loadProject = (item: SavedProject) => {
        setIdea(item.idea);
        setBoardId(item.boardId);
        void generate(item.idea, item.boardId as BoardId);
    };
    const deleteProject = (id: string) => {
        setProjectsRaw(JSON.stringify(projects.filter((item) => item.id !== id)));
    };
    const [aiBusy, setAiBusy] = useState(false);
    const [aiError, setAiError] = useState<AiFailure | null>(null);

    const ready = Boolean(savedIdea.ready) && Boolean(savedBoard.ready);

    const generate = async (text: string, board: BoardId) => {
        const trimmed = text.trim();
        if (!trimmed || aiBusy) return;
        setFindings(null);
        setAiError(null);
        if (!hasAiKey(config)) {
            setPlan(buildPlan(trimmed, board));
            setTab('hardware');
            return;
        }
        setAiBusy(true);
        const outcome = await callGemini(config, trimmed, BOARDS[board]);
        setAiBusy(false);
        if (outcome.ok) {
            setPlan(planFromAi(trimmed, board, outcome.result, outcome.model));
            setTab('hardware');
        } else {
            setAiError(outcome.failure);
        }
    };

    useEffect(() => {
        if (!ready || plan) return;
        const stored = idea.trim();
        if (stored) setPlan(buildPlan(stored, boardId as BoardId));
    }, [ready, plan, idea, boardId]);

    const stale = Boolean(plan) && (plan!.idea !== idea.trim() || plan!.board.id !== boardId);

    return <FileCard lang="ar" dir="rtl">
        <Header
            title="من فكرة لمشروع هاردوير كامل"
            fact={`${PART_COUNT} مكوّن و٣ بوردات`}
            intro="اكتب فكرتك بالحرف زي ما انت عايزها، والمحرك يبنيلك المكونات والتوصيلات والكود. من غير مفتاح بيشتغل بمحرك قواعد مكتوب بإيد، وبمفتاحك انت من Google AI Studio بيبنيها Gemini."
        />
        <nav className="hw-tabs" aria-label="أقسام المشروع">
            {TABS.map((item) => (
                <FileButton key={item.id} compact selected={tab === item.id} onClick={() => setTab(item.id)}>{item.label}</FileButton>
            ))}
        </nav>

        {tab === 'idea' && <IdeaTab
            idea={idea}
            onIdea={(value) => { if (savedIdea.ready) setIdea(value); }}
            boardId={boardId}
            onBoard={(value) => { if (savedBoard.ready) setBoardId(value); }}
            onGenerate={(text, board) => { void generate(text, board); }}
            config={config}
            onOpenSettings={() => setTab('settings')}
            aiBusy={aiBusy}
            aiError={aiError}
            projects={projects}
            onSaveProject={saveProject}
            onLoadProject={loadProject}
            onDeleteProject={deleteProject}
        />}

        {tab === 'settings' && <SettingsTab
            config={config}
            ready={Boolean(savedKey.ready)}
            storageFailed={storageFailed}
            onEndpoint={(value) => { if (savedEndpoint.ready) setEndpoint(value); }}
            onModel={(value) => { if (savedModel.ready) { setModel(value); resetModelCache(); } }}
            onSaveKey={(value) => { setKey(value); resetModelCache(); setAiError(null); }}
            onClearKey={() => { setKey(''); resetModelCache(); setAiError(null); }}
        />}

        {tab !== 'idea' && tab !== 'settings' && !plan && <EmptyPlan onStart={() => setTab('idea')} />}

        {tab === 'hardware' && plan && <HardwareTab plan={plan} stale={stale} config={config} onRegenerate={() => { void generate(idea, boardId as BoardId); }} onOpenSettings={() => setTab('settings')} onRevised={(next, nextIdea) => { setPlan(next); setIdea(nextIdea); setFindings(null); }} />}
        {tab === 'code' && plan && <CodeTab plan={plan} code={customCode} onCode={setCustomCode} findings={findings} onFindings={setFindings} />}
        {tab === 'test' && plan && <TestTab plan={plan} source={source} onSource={(value) => { if (savedSource.ready) setSource(value); }} />}
        {tab === 'export' && plan && <ExportTab plan={plan} source={source} />}

        <InstallBar />

        <Closing>
            الأرقام من داتاشيت المكونات والأسعار تقديرية. الصفحة مش بترفع كود على بورد ولا بتشتري حاجة. مشروعك محفوظ على الجهاز ده بس، ومفتاحك كذلك: بيتحفظ في المتصفح ده ومش جزء من الصفحة.
        </Closing>
    </FileCard>;
}
