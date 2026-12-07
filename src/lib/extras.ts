import type { Plan } from './plan';
import type { Efficiency } from './sim';
import { formatHours } from './sim';
import { planToText } from './text';
import { assemblySteps, buildAssembly } from './assembly';

/* أسعار تقديرية من داتاشيت السوق المحلي، مش أسعار متاجر ومفيش لينكات شراء. */
export type ShopRow = { name: string; en: string; qty: number; unit: number; total: number; note: string };

export function shoppingList(plan: Plan): { rows: ShopRow[]; total: number } {
    const rows: ShopRow[] = [{
        name: plan.board.name,
        en: plan.board.mcu,
        qty: 1,
        unit: plan.board.price,
        total: plan.board.price,
        note: 'البورد',
    }];
    plan.parts.forEach((line) => {
        rows.push({
            name: line.part.ar,
            en: line.part.en,
            qty: line.qty,
            unit: line.part.price,
            total: line.part.price * line.qty,
            note: line.part.note || line.role,
        });
    });
    const total = rows.reduce((sum, row) => sum + row.total, 0);
    return { rows, total };
}

/* حساب الكهرباء: تيار الحمل مقابل اللي البورد يقدر يطلّعه من منظمه. */
export type PowerBudget = {
    total: number;
    idle: number;
    boardOwn: number;
    limit: number;
    headroom: number;
    level: 'ok' | 'tight' | 'over';
    title: string;
    detail: string;
};

const LOAD_LIMIT: Record<string, number> = {
    // أقصى حمل على مخرج ٥ فولت من منظم البورد (USB ٥٠٠ مللي ناقص البورد نفسه وهامش أمان)
    uno: 400,
    nano: 300,
    esp32: 250,
};

export function powerBudget(plan: Plan): PowerBudget {
    const total = plan.currentActive;
    const idle = plan.currentIdle;
    const boardOwn = plan.board.boardCurrent;
    const limit = LOAD_LIMIT[plan.board.id] || 400;
    const headroom = limit - (total - boardOwn);
    if (headroom < 0) {
        return {
            total,
            idle,
            boardOwn,
            limit,
            headroom,
            level: 'over',
            title: 'الحمل أكبر من قدرة البورد',
            detail: `المكونات بتسحب ${total} مللي، والبورد نفسه ${boardOwn} مللي، والحد الآمن للحمل على مخرج البورد ${limit} مللي. زوّد مصدر خارجي ٥ فولت ووصّل الأرضي المشترك.`,
        };
    }
    if (headroom < limit * 0.15) {
        return {
            total,
            idle,
            boardOwn,
            limit,
            headroom,
            level: 'tight',
            title: 'الحمل قريب من الحد',
            detail: `فاضل ${headroom} مللي بس قبل حد ${limit} مللي. لو هتضيف مكوّن تاني أو تشغّل الريليه والمضخة مع بعض، استخدم مصدر خارجي.`,
        };
    }
    return {
        total,
        idle,
        boardOwn,
        limit,
        headroom,
        level: 'ok',
        title: 'البورد يشيل الحمل ده',
        detail: `الحمل ${total - boardOwn} مللي من حد ${limit} مللي، وفاضل ${headroom} مللي. أقصى تيار من البِن الواحد ${plan.board.pinCurrent} مللي.`,
    };
}

export type Trouble = { symptom: string; checks: string[] };

function has(plan: Plan, pattern: RegExp): boolean {
    return plan.parts.some((line) => pattern.test((line.part.key + ' ' + line.part.en + ' ' + line.part.ar).toLowerCase()));
}

export function troubleshooting(plan: Plan): Trouble[] {
    const items: Trouble[] = [];
    const budget = powerBudget(plan);

    items.push({
        symptom: 'البورد مش بيشتغل خالص (مفيش لمبة باور)',
        checks: [
            'كابل USB بتاع شحن بس مش بيوصّل داتا — جرّب كابل تاني.',
            'شوف لمبة الباور على البورد. لو مش نوّرت، المشكلة في التغذية مش في الكود.',
            'افصل كل الأسلاك وجرّب ترفع كود فاضي. لو اشتغل، فيه قصر في التوصيل.',
        ],
    });

    if (budget.level !== 'ok') {
        items.push({
            symptom: 'البورد بيعمل رستارت أو بيفصل لما الحمل يشتغل',
            checks: [
                `الحمل ${budget.total} مللي والحد ${budget.limit} مللي — شوف تبويب «حساب الكهرباء».`,
                'وصّل مصدر خارجي للمضخة/الريليه/السيرفو، واربط الأرضي المشترك مع البورد.',
            ],
        });
    }

    if (has(plan, /lcd|oled|شاشة|bmp280/)) {
        items.push({
            symptom: 'الشاشة سودة أو الحروف طالعة مربعات',
            checks: [
                'لِف المقاومة المتغيرة (البوتنشيومتر) على ضهر موديول I2C لحد ما الحروف تبان.',
                'اتأكد من العنوان: 0x27 أو 0x3F — فيه سكتش I2C Scanner بيقولك العنوان الصح.',
                'SDA على A4 وSCL على A5 في الأونو، ومتنساش التغذية والأرضي.',
            ],
        });
    }

    if (has(plan, /relay|ريليه/)) {
        items.push({
            symptom: 'الريليه بيفصل ويوصل لوحده أو مش بيعمل كليك',
            checks: [
                'أرضي مشترك بين مصدر الحمل والبورد — ده أكتر سبب للسلوك العشوائي.',
                'بِن الإشارة على D2/D3 حسب الجدول، والريليه بيشتغل على ٥ فولت.',
                'لو بيعمل كليك ومش بيوصّل الحمل، راجع طرف NO وCOM.',
            ],
        });
    }

    if (has(plan, /servo|motor|pump|مضخة|سيرفو|موتور|valve|محبس|fan|مروحة|stepper/)) {
        items.push({
            symptom: 'المضخة أو الموتور بيعمل رستارت للبورد',
            checks: [
                'غذّي المحرك من مصدر منفصل، والأرضي مشترك.',
                'متوصّلش المحرك على ٥ فولت البورد مباشرة.',
                'حط دايود عكسي على الحمل الحثّي لو مفيش على موديول الريليه.',
            ],
        });
    }

    if (has(plan, /ultrasonic|مسافة/)) {
        items.push({
            symptom: 'قراءة المسافة ثابتة أو صفر',
            checks: [
                'TRIG وECHO متعكوسين؟ جرّب تبدّلهم.',
                'الحساس بيشتغل على ٥ فولت، ومداه من ٢ سنتي لـ٤ متر.',
                'لو القراءة ٠ على طول، زوّد مهلة الانتظار في الكود (timeout).',
            ],
        });
    }

    if (has(plan, /soil|water|تربة|ماء/)) {
        items.push({
            symptom: 'قراءة حساس التربة أو الماء عشوائية',
            checks: [
                'اتأكد إنه على بِن تماثلي (A0) مش رقمي.',
                'خد قراءتين مرجعيتين: في الهوا وفي المية، وحطهم في الكود.',
                'الحساسات المقاومية بتتأكسد — نضّفها أو استخدم نوع سعوي.',
            ],
        });
    }

    if (has(plan, /pir|حركة/)) {
        items.push({
            symptom: 'حساس الحركة بيدي إشارة على طول',
            checks: [
                'استنى من ٣٠ لـ٦٠ ثانية بعد التغذية — الحساس بيعمل تسخين.',
                'اضبط البوتنشيومتر: الحساسية والوقت (الجمبر H بيخلي الإشارة تفضل مدة أطول).',
                'بعّده عن مصدر حرارة أو شمس مباشرة.',
            ],
        });
    }

    if (has(plan, /dht|حرارة/)) {
        items.push({
            symptom: 'قراءة الحرارة بتطلع -999 أو أصفار',
            checks: [
                'مقاومة ١٠ كيلو بين DATA وVCC مطلوبة.',
                'استنى ثانيتين على الأقل بين كل قراءة والتانية.',
                'اتأكد من بِن الداتا زي ما هو في الجدول.',
            ],
        });
    }

    if (has(plan, /buzzer|بازر|صفارة/)) {
        items.push({
            symptom: 'البازر صوته واطي أو مش بيصوّت',
            checks: [
                'فيه بازر نشط (بيصوّت لوحده) وبازر سلبي (محتاج تردد) — الكود بيفترض واحد منهم.',
                'جرّب توصيله على ٥ فولت مباشرة عشان تتأكد إنه شغال.',
            ],
        });
    }

    if (plan.rules.length) {
        items.push({
            symptom: 'القرار مش بيتنفذ زي المتوقع',
            checks: [
                'افتح السيريال مونيتور وشوف القراءة الحقيقية وقت الحالة.',
                'قارنها بالحد المكتوب في «القراءات والقرارات»، وعدّل الحد لو قراءتك مختلفة.',
                'شوف المحاكاة في التبويب ده — بتطبّق نفس القواعد على أرقام تجريبية.',
            ],
        });
    }

    items.push({
        symptom: 'الكود بيرفع لكن مفيش حاجة بتحصل',
        checks: [
            'اختار البورد والمنفذ الصح في Arduino IDE.',
            'اتأكد إن الأرضي مشترك بين كل حاجة.',
            'شوف السيريال مونيتور على ٩٦٠٠ بود.',
        ],
    });

    return items;
}

export function singleFileDoc(plan: Plan, eff: Efficiency): string {
    const shop = shoppingList(plan);
    const budget = powerBudget(plan);
    const troubles = troubleshooting(plan);
    const steps = assemblySteps(plan);
    const svg = buildAssembly(plan).svg;
    const lines: string[] = [];

    lines.push(planToText(plan, eff).trim());
    lines.push('');
    lines.push('════════════════════════════');
    lines.push('قايمة الشراء (أسعار تقديرية)');
    lines.push('════════════════════════════');
    shop.rows.forEach((row, i) => {
        lines.push(`${i + 1}) ${row.name} × ${row.qty} — ${row.unit} ج.م للواحد = ${row.total} ج.م`);
    });
    lines.push(`الإجمالي التقديري: ${shop.total} ج.م`);
    lines.push('الأسعار تقديرية من داتاشيت السوق المحلي، مش سعر متجر ومفيش لينكات شراء.');
    lines.push('');
    lines.push('════════════════════════════');
    lines.push('حساب الكهرباء');
    lines.push('════════════════════════════');
    lines.push(budget.title);
    lines.push(budget.detail);
    lines.push(`التيار وقت التشغيل: ${plan.currentActive} مللي — وقت السكون: ${plan.currentIdle} مللي.`);
    if (!eff.plugIn) {
        lines.push(`العمر على ${eff.batteryLabel}: ${formatHours(eff.activeHours)} تشغيل، ${formatHours(eff.idleHours)} سكون.`);
    }
    lines.push('');
    lines.push('════════════════════════════');
    lines.push('خطوات التركيب');
    lines.push('════════════════════════════');
    steps.forEach((step, i) => {
        lines.push(`${i + 1}. ${step.title}`);
        if (step.detail) lines.push(`   ${step.detail}`);
    });
    lines.push('');
    lines.push('════════════════════════════');
    lines.push('اختبار وحل مشاكل');
    lines.push('════════════════════════════');
    troubles.forEach((item) => {
        lines.push(`• ${item.symptom}`);
        item.checks.forEach((check) => lines.push(`   - ${check}`));
    });
    lines.push('');
    lines.push('════════════════════════════');
    lines.push('الرسمة (SVG)');
    lines.push('════════════════════════════');
    lines.push('انسخ الكود اللي تحت وحطه في ملف اسمه assembly.svg وافتحه في أي متصفح.');
    lines.push('');
    lines.push(svg);
    return lines.join('\n');
}
