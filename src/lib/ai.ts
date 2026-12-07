import { BOARDS } from './boards';
import type { Board, BoardId } from './boards';
import { getPart, PARTS } from './parts';
import type { Part } from './parts';
import { makeReading } from './assemble';
import type { PinRow, Reading, Rule } from './assemble';
import type { Plan, PlanPart } from './plan';
import { planToText } from './text';

export type AiComponent = { id: string; qty: number; role: string };
export type AiWiring = { from: string; to: string; note: string };
export type AiLimit = { output: string; sensor: string; op: '>' | '<'; value: number; onLabel: string; offLabel: string };

export type AiResult = {
    title: string;
    summary: string;
    components: AiComponent[];
    wiring: AiWiring[];
    steps: string[];
    code: string;
    limits: AiLimit[];
    assumptions: string[];
    rejected: string[];
};

export type AiFailureKind = 'nokey' | 'endpoint' | 'auth' | 'quota' | 'network' | 'model' | 'server' | 'format' | 'unknown';
export type AiFailure = { kind: AiFailureKind; message: string; detail: string };

const API_HOST = 'https://generativelanguage.googleapis.com';

// مفيش أي مفتاح مكتوب في الكود. المفتاح بيجي من إعدادات المستخدم وبيتحفظ على متصفحه بس.
export const DEFAULT_ENDPOINT = API_HOST + '/v1beta';

// مفتاح اختياري للبداية: لو حطيته في ملف .env باسم VITE_GEMINI_API_KEY، الصفحة تبدأ بيه.
// أي مفتاح بتحفظه من الإعدادات بيبقى هو المستخدم بدل ده. لو فاضي، الصفحة بتشتغل بمحرك القواعد.
export const DEFAULT_AI_KEY = ((import.meta.env?.VITE_GEMINI_API_KEY as string | undefined) || '').trim();

// الصفحة بتتكلم مع Google Generative Language API بس، عشان المفتاح ميتبعش لأي عنوان تاني.
export const ALLOWED_ORIGINS = [API_HOST];

export const NO_KEY_MESSAGE = 'مفيش مفتاح محفوظ، افتح الإعدادات والصق مفتاحك';

export type AiConfig = { endpoint: string; model: string; key: string };

export function hasAiKey(config: AiConfig): boolean {
    return Boolean(config.key.trim());
}

function noKeyFailure(): AiFailure {
    return { kind: 'nokey', message: NO_KEY_MESSAGE, detail: '' };
}

type ResolvedEndpoint = { ok: true; base: string; modelHint: string } | { ok: false; failure: AiFailure };

// عنوان المستخدم ممكن يكون base زي /v1beta، أو عنوان الطلب كامل، أو فيه {model}.
// بنطبّع الاتنين لنفس الـbase، وبنرفض أي أوريجن مش مسموح للصفحة.
export function resolveEndpoint(raw: string): ResolvedEndpoint {
    const text = raw.trim() || DEFAULT_ENDPOINT;
    let url: URL;
    try {
        url = new URL(text);
    } catch {
        return { ok: false, failure: { kind: 'endpoint', message: 'عنوان الـendpoint مش صحيح. اكتبه كامل زي ' + DEFAULT_ENDPOINT, detail: text.slice(0, 160) } };
    }
    if (url.protocol !== 'https:') {
        return { ok: false, failure: { kind: 'endpoint', message: 'الـendpoint لازم يبدأ بـhttps://', detail: url.protocol } };
    }
    if (!ALLOWED_ORIGINS.includes(url.origin)) {
        return {
            ok: false,
            failure: {
                kind: 'endpoint',
                message: 'الصفحة مسموح لها تتصل بـ' + ALLOWED_ORIGINS.join(' · ') + ' بس، ومش بـ' + url.origin + '.',
                detail: url.origin,
            },
        };
    }
    let base = (url.origin + url.pathname).replace(/\/+$/, '');
    let modelHint = '';
    const withModel = base.match(/\/models\/([^/]+?)(:generateContent)?$/);
    if (withModel) {
        modelHint = decodeURIComponent(withModel[1]);
        base = base.slice(0, withModel.index).replace(/\/+$/, '');
    }
    return { ok: true, base: base || url.origin, modelHint };
}

let cachedModels: { key: string; models: string[] } | null = null;

export function resetModelCache(): void {
    cachedModels = null;
}

// الموديل مش ثابت في الكود: بنجيبه من ListModels وقت التوليد.
function rankModel(name: string): number {
    let score = 0;
    if (/flash-lite/.test(name)) score += 30;
    else if (/flash/.test(name)) score += 20;
    else if (/pro/.test(name)) score += 10;
    if (/^gemini/.test(name)) score += 6;
    if (/preview|experimental|-exp|-latest/.test(name)) score -= 8;
    if (/image|tts|audio|embedding|aqa|veo|imagen|robotics|computer|guard|learnlm|thinking|deep-research/.test(name)) score -= 60;
    return score;
}

export async function listModels(config: AiConfig): Promise<{ ok: true; models: string[] } | { ok: false; failure: AiFailure }> {
    const key = config.key.trim();
    if (!key) return { ok: false, failure: noKeyFailure() };
    const resolved = resolveEndpoint(config.endpoint);
    if (!resolved.ok) return { ok: false, failure: resolved.failure };
    const base = resolved.base;
    const cacheKey = key + '|' + base;
    if (cachedModels && cachedModels.key === cacheKey && cachedModels.models.length) {
        return { ok: true, models: cachedModels.models };
    }
    const names: string[] = [];
    let pageToken = '';
    for (let page = 0; page < 4; page += 1) {
        const url = base + '/models?pageSize=200' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
        let response: Response;
        try {
            response = await fetch(url, { method: 'GET', headers: { 'x-goog-api-key': key } });
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return { ok: false, failure: { kind: 'network', message: 'مفيش اتصال بالنت، أو الاتصال بالسيرفر اتقطع.', detail: message } };
        }
        if (!response.ok) {
            const body = await response.text();
            const failure = failureFrom(response.status, body);
            if (failure.kind === 'auth' || failure.kind === 'quota') return { ok: false, failure };
            return {
                ok: false,
                failure: {
                    kind: 'model',
                    message: 'مش عارف أجيب قايمة الموديلات المتاحة للمفتاح ده من السيرفر. جرّب تاني بعد شوية.',
                    detail: failure.detail,
                },
            };
        }
        let payload: { models?: { name?: string; supportedGenerationMethods?: string[] }[]; nextPageToken?: string };
        try {
            payload = (await response.json()) as typeof payload;
        } catch {
            return { ok: false, failure: { kind: 'format', message: 'رد السيرفر لقايمة الموديلات مش مفهوم. جرّب تاني.', detail: 'bad json' } };
        }
        for (const model of payload.models || []) {
            const raw = typeof model.name === 'string' ? model.name : '';
            const methods = model.supportedGenerationMethods || [];
            if (!raw || !methods.includes('generateContent')) continue;
            const short = raw.replace(/^models\//, '');
            if (!names.includes(short)) names.push(short);
        }
        pageToken = typeof payload.nextPageToken === 'string' ? payload.nextPageToken : '';
        if (!pageToken) break;
    }
    if (!names.length) {
        return {
            ok: false,
            failure: {
                kind: 'model',
                message: 'مفيش ولا موديل متاح للتوليد على المفتاح ده. اتأكد إن الـGenerative Language API مفعّل على المشروع في AI Studio.',
                detail: 'ListModels returned no generateContent model',
            },
        };
    }
    const models = names.slice().sort((a, b) => rankModel(b) - rankModel(a));
    cachedModels = { key: cacheKey, models };
    return { ok: true, models };
}

export function catalogLines(): string {
    return Object.values(PARTS)
        .map((part) => part.key + ' | ' + part.ar + ' | ' + part.v + ' | ' + part.iMa + ' مللي أمبير | ' + part.en)
        .join('\n');
}

function boardLines(board: Board): string {
    return [
        'البورد: ' + board.name + ' (' + board.mcu + ') — منطق ' + board.logic + ' — ' + board.clock,
        'بِنات رقمية: ' + board.digital.join(', '),
        'بِنات PWM: ' + board.pwm.join(', '),
        'بِنات تماثلية: ' + board.analogIn.join(', ') + ' (أقصى قراءة ' + board.analogMax + ')',
        'I2C: SDA ' + board.i2c[0] + ' / SCL ' + board.i2c[1],
        'SPI: ' + board.spi.join(', '),
        'أقصى تيار من البِن: ' + board.pinCurrent + ' مللي أمبير',
    ].join('\n');
}

export function buildPrompt(idea: string, board: Board): { system: string; user: string } {
    const system = [
        'أنت مهندس إلكترونيات بتبني مشاريع أردوينو وESP32. بترد بـ JSON صحيح بس، من غير أي كلام قبله أو بعده.',
        'المكونات لازم تكون من المكتبة اللي هتوصلك، بالـ id بالحرف. ممنوع تخترع مكوّن أو id جديد.',
        'التوصيلات لازم تستخدم أسماء البِنات المتاحة على البورد بس.',
        'الكود لازم يكون sketch كامل: includes، تعريفات البِنات، setup، loop.',
    ].join('\n');

    const user = [
        'فكرة المشروع اللي المستخدم كتبها بالحرف:',
        '"""',
        idea.trim(),
        '"""',
        '',
        'مكتبة المكونات المتاحة (id | الاسم | الفولت | التيار | الاسم الإنجليزي):',
        catalogLines(),
        '',
        'البورد المختار:',
        boardLines(board),
        '',
        'رجّع JSON بالشكل ده بالحرف:',
        '{',
        '  "title": "اسم المشروع بالعربي في سطر",',
        '  "summary": "جملة أو جملتين بتشرح المشروع بيعمل إيه",',
        '  "components": [{"id": "id من المكتبة", "qty": 1, "role": "وظيفته في المشروع بالعربي"}],',
        '  "wiring": [{"from": "D2", "to": "DHT22 · DATA", "note": "ملاحظة قصيرة أو فاضي"}],',
        '  "steps": ["خطوة تجميع بالعربي"],',
        '  "code": "كود Arduino كامل كنص واحد فيه \\n",',
        '  "limits": [{"output": "اسم المخرج بالعربي", "sensor": "temp", "op": ">", "value": 30, "onLabel": "شغالة", "offLabel": "واقفة"}],',
        '  "assumptions": ["افتراض أو حد لازم المستخدم يعرفه"]',
        '}',
        '',
        'قواعد:',
        '- sensor في limits لازم يكون واحد من: temp, soil, gas, motion, distance, light, flame, water, access, weight, current, count, button.',
        '- لو الفكرة فيها أكتر من متطلب، نفّذهم كلهم، مش واحد بس.',
        '- من غير أسعار ولا لينكات متاجر.',
        '- الكود يطابق المكونات والتوصيلات اللي في نفس الـJSON.',
    ].join('\n');

    return { system, user };
}

function parseJson(text: string): unknown {
    let body = text.trim();
    const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) body = fence[1].trim();
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start >= 0 && end > start) body = body.slice(start, end + 1);
    return JSON.parse(body);
}

function asString(value: unknown, fallback: string): string {
    return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function asArray(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
}

export function validateResult(raw: unknown): AiResult {
    const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rejected: string[] = [];
    const components: AiComponent[] = [];

    for (const item of asArray(source.components)) {
        const entry = (item || {}) as Record<string, unknown>;
        const id = typeof entry.id === 'string' ? entry.id.trim() : '';
        if (!id) continue;
        if (!PARTS[id]) {
            rejected.push(id);
            continue;
        }
        const qty = Math.max(1, Math.min(20, Math.round(Number(entry.qty) || 1)));
        const role = asString(entry.role, 'مكوّن في المشروع');
        const existing = components.find((line) => line.id === id);
        if (existing) existing.qty += qty;
        else components.push({ id, qty, role });
    }

    const wiring: AiWiring[] = [];
    for (const item of asArray(source.wiring)) {
        const entry = (item || {}) as Record<string, unknown>;
        const from = typeof entry.from === 'string' ? entry.from.trim() : '';
        const to = typeof entry.to === 'string' ? entry.to.trim() : '';
        if (!from || !to) continue;
        wiring.push({ from, to, note: typeof entry.note === 'string' ? entry.note.trim() : '' });
    }

    const limits: AiLimit[] = [];
    for (const item of asArray(source.limits)) {
        const entry = (item || {}) as Record<string, unknown>;
        const sensor = typeof entry.sensor === 'string' ? entry.sensor.trim() : '';
        const output = typeof entry.output === 'string' ? entry.output.trim() : '';
        const op = entry.op === '<' ? '<' : '>';
        const value = Number(entry.value);
        if (!sensor || !output || !Number.isFinite(value)) continue;
        limits.push({
            output,
            sensor,
            op,
            value,
            onLabel: asString(entry.onLabel, 'شغال'),
            offLabel: asString(entry.offLabel, 'واقف'),
        });
    }

    return {
        title: asString(source.title, 'مشروع من فكرتك'),
        summary: asString(source.summary, ''),
        components,
        wiring,
        steps: asArray(source.steps).filter((step): step is string => typeof step === 'string' && Boolean(step.trim())),
        code: typeof source.code === 'string' ? source.code : '',
        limits,
        assumptions: asArray(source.assumptions).filter((item): item is string => typeof item === 'string' && Boolean(item.trim())),
        rejected,
    };
}

function failureFrom(status: number, body: string): AiFailure {
    let reason = '';
    let detail = body.slice(0, 300);
    try {
        const parsed = JSON.parse(body) as { error?: { status?: string; message?: string } };
        reason = parsed.error?.status || '';
        detail = parsed.error?.message || detail;
    } catch {
        detail = body.slice(0, 300);
    }
    const haystack = (reason + ' ' + detail).toLowerCase();
    if (status === 429 || reason === 'RESOURCE_EXHAUSTED') {
        return { kind: 'quota', message: 'الحصة خلصت أو عدّيت الحد المسموح للمفتاح ده. استنى شوية وجرّب تاني.', detail };
    }
    if (status === 401 || reason === 'UNAUTHENTICATED' || /api[_ ]key[_ ](not valid|invalid|expired|missing)/.test(haystack) || reason === 'API_KEY_INVALID') {
        return { kind: 'auth', message: 'المفتاح غلط أو مش مفعّل. راجع المفتاح من AI Studio وانسخه كامل.', detail };
    }
    if (status === 403 || reason === 'PERMISSION_DENIED') {
        return { kind: 'auth', message: 'المفتاح مش مسموح له يستخدم الموديل ده. اتأكد إن الـGenerative Language API مفعّل على المشروع.', detail };
    }
    if (status === 404 || reason === 'NOT_FOUND') {
        return { kind: 'model', message: 'الموديل مش متاح للمفتاح ده. جرّب مفتاح تاني أو استنى لما يتاح.', detail };
    }
    if (status >= 500) {
        return { kind: 'server', message: 'السيرفر مش راد دلوقتي. جرّب تاني بعد شوية.', detail };
    }
    return { kind: 'unknown', message: 'الطلب ما نجحش. جرّب تاني، ولو المشكلة كملت راجع المفتاح.', detail };
}

export async function callGemini(config: AiConfig, idea: string, board: Board): Promise<{ ok: true; result: AiResult; model: string } | { ok: false; failure: AiFailure }> {
    return runPrompt(config, buildPrompt(idea, board));
}

/* تعديل خطة موجودة بكلام المستخدم: نفس صيغة الرد، بس بمشروع حالي وتعديل مطلوب. */
export function buildRevisePrompt(plan: Plan, instruction: string): { system: string; user: string } {
    const base = buildPrompt(plan.idea || plan.title, plan.board);
    const summary = planToText(plan, { batteryLabel: '', activeHours: null, idleHours: null, plugIn: true });
    const head = summary.split('القراءات والقرارات')[0].trim();
    const current = [
        'المشروع الحالي:',
        head,
        '',
        'التعديل المطلوب من المستخدم:',
        instruction.trim(),
        '',
        'رجّع الخطة كاملة بعد التعديل بنفس صيغة JSON المطلوبة فوق. عدّل المكونات والتوصيلات والكود والحدود اللي لزم تتغير، وسيب الباقي زي ما هو.',
        'سيب title وsummary زي ما هما بالحرف، إلا لو التعديل بيغيّر وظيفة المشروع الأساسية.',
    ].join('\n');
    const cut = base.user.indexOf('رجّع JSON بالشكل ده بالحرف:');
    const prefix = cut > 0 ? base.user.slice(0, cut) : base.user;
    return { system: base.system, user: prefix + current };
}

export async function revisePlan(config: AiConfig, plan: Plan, instruction: string): Promise<{ ok: true; result: AiResult; model: string } | { ok: false; failure: AiFailure }> {
    return runPrompt(config, buildRevisePrompt(plan, instruction));
}

async function runPrompt(config: AiConfig, prompt: { system: string; user: string }): Promise<{ ok: true; result: AiResult; model: string } | { ok: false; failure: AiFailure }> {
    const key = config.key.trim();
    if (!key) return { ok: false, failure: noKeyFailure() };
    const resolved = resolveEndpoint(config.endpoint);
    if (!resolved.ok) return { ok: false, failure: resolved.failure };
    const base = resolved.base;

    // لو المستخدم كتب موديل بنستخدمه زي ما هو. لو سابه فاضي، بنجيب الموديلات المتاحة للمفتاح ونختار منها.
    const asked = (config.model.trim() || resolved.modelHint).replace(/^models\//, '');
    let models: string[] = [];
    if (asked) {
        models = [asked];
    } else {
        const listed = await listModels(config);
        if (!listed.ok) return { ok: false, failure: listed.failure };
        models = listed.models.slice(0, 3);
    }

    let lastFailure: AiFailure | null = null;

    for (const model of models) {
        let response: Response;
        try {
            response = await fetch(base + '/models/' + model + ':generateContent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: prompt.system }] },
                    contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
                    generationConfig: { temperature: 0.4, maxOutputTokens: 8192, responseMimeType: 'application/json' },
                }),
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return { ok: false, failure: { kind: 'network', message: 'مفيش اتصال بالنت، أو الاتصال بالسيرفر اتقطع.', detail: message } };
        }

        if (!response.ok) {
            const body = await response.text();
            const failure = failureFrom(response.status, body);
            lastFailure = failure;
            if (failure.kind === 'model') continue;
            return { ok: false, failure };
        }

        let payload: unknown;
        try {
            payload = await response.json();
        } catch {
            return { ok: false, failure: { kind: 'format', message: 'رد السيرفر مش JSON مفهوم. جرّب تاني.', detail: 'bad json' } };
        }

        const candidate = (payload as { candidates?: { content?: { parts?: { text?: string }[] } }[] }).candidates?.[0];
        const text = (candidate?.content?.parts || []).map((part) => part.text || '').join('');
        if (!text.trim()) {
            return { ok: false, failure: { kind: 'format', message: 'الموديل رجع رد فاضي. جرّب تكتب الفكرة تاني أو بتفصيل أكتر.', detail: JSON.stringify(payload).slice(0, 300) } };
        }

        let parsed: unknown;
        try {
            parsed = parseJson(text);
        } catch {
            return { ok: false, failure: { kind: 'format', message: 'رد الموديل مش JSON صحيح. جرّب تاني.', detail: text.slice(0, 300) } };
        }

        const result = validateResult(parsed);
        if (!result.components.length) {
            return { ok: false, failure: { kind: 'format', message: 'الموديل مرجّعش أي مكوّن من مكتبتك. جرّب تكتب الفكرة تاني.', detail: text.slice(0, 300) } };
        }
        return { ok: true, result, model };
    }

    return { ok: false, failure: lastFailure || { kind: 'model', message: 'مفيش موديل من القايمة قبل الطلب. جرّب تاني.', detail: '' } };
}

export function planFromAi(idea: string, boardId: BoardId, result: AiResult, model: string): Plan {
    const board = BOARDS[boardId];
    const parts: PlanPart[] = result.components.map((line) => ({ part: getPart(line.id) as Part, qty: line.qty, role: line.role }));
    const cost = parts.reduce((sum, line) => sum + line.part.price * line.qty, board.price);
    const currentActive = parts.reduce((sum, line) => sum + line.part.iMa * line.qty, board.boardCurrent);
    const currentIdle = parts.reduce((sum, line) => sum + line.part.iIdle * line.qty, board.boardCurrent);

    const matchPart = (text: string): Part | undefined => {
        const hay = text.toLowerCase();
        const found = parts.find((line) => hay.includes(line.part.en.toLowerCase()) || hay.includes(line.part.ar) || hay.includes(line.part.key));
        return found ? found.part : undefined;
    };
    const signalRows: PinRow[] = result.wiring.map((row) => {
        const part = matchPart(row.to) || matchPart(row.from);
        const kind = part ? (part.cat === 'sensor' ? 'دخل' : 'خرج') : 'توصيل';
        return { boardPin: row.from, partKey: part ? part.key : '', partName: row.to, partPin: '', kind, note: row.note || undefined };
    });

    const readings: Reading[] = [];
    const rules: Rule[] = [];
    const missingSensors: string[] = [];
    for (const limit of result.limits) {
        let reading = readings.find((item) => item.key === limit.sensor);
        if (!reading) {
            const made = makeReading(limit.sensor, '');
            if (!made) {
                if (!missingSensors.includes(limit.sensor)) missingSensors.push(limit.sensor);
                continue;
            }
            readings.push(made);
            reading = made;
        }
        rules.push({
            key: limit.output,
            label: limit.output,
            partKey: '',
            sensorKey: limit.sensor,
            op: limit.op,
            threshold: limit.value,
            on: limit.onLabel,
            off: limit.offLabel,
        });
    }

    const libraries: string[] = [];
    for (const line of result.code.split('\n')) {
        const match = line.match(/^\s*#include\s*[<"]([^>"]+)[>"]/);
        if (match) libraries.push(match[1]);
    }

    const simNote = !readings.length
        ? 'المحاكاة مش متاحة للفكرة دي: الموديل مرجّعش حدود قرار على حساسات معروفة.'
        : missingSensors.length
            ? 'المحاكاة بتغطي القراءات المعروفة بس. حساسات مش معروفة في المحاكاة: ' + missingSensors.join(' · ')
            : '';

    const assumptions = [
        ...result.assumptions,
        'الخطة دي مولّدة بـ' + model + ' من Google، فالأرقام والكود محتاجين مراجعة قبل التنفيذ.',
        'المكونات اتقبلت من مكتبة الموقع بس، وأي مكوّن مش في المكتبة اترفض.',
    ];
    if (result.rejected.length) assumptions.push('مكونات الموديل رشّحها ومش في المكتبة فاترفضت: ' + result.rejected.join(' · '));

    const score = 6 + parts.length + libraries.length * 2 + rules.length * 2;
    const label = score <= 16 ? 'بسيط' : score <= 28 ? 'متوسط' : 'متقدم';

    return {
        idea,
        board,
        source: 'ai',
        model,
        features: [],
        title: result.title,
        summary: result.summary,
        parts,
        signalRows,
        powerRows: [],
        pinMap: {},
        libraries,
        steps: result.steps.length ? result.steps : ['راجع التوصيلات والكود قبل التنفيذ.'],
        assumptions,
        warnings: result.rejected.length ? ['فيه مكونات اترفضت لأنها مش في المكتبة. شوف الافتراضات.'] : [],
        notes: [],
        code: result.code,
        readings,
        rules,
        simNote,
        cost,
        currentActive: Math.round(currentActive),
        currentIdle: Math.round(currentIdle),
        complexity: { score, label, reasons: [parts.length + ' مكوّن', rules.length + ' قرار', libraries.length + ' مكتبة'] },
    };
}
