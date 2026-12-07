import type { Plan } from './plan';
import type { Efficiency } from './sim';
import { formatHours } from './sim';

export function planToText(plan: Plan, eff: Efficiency): string {
    const lines: string[] = [];
    lines.push(`خطة مشروع: ${plan.title}`);
    lines.push(`الفكرة: ${plan.idea.trim() || '—'}`);
    lines.push(`البورد: ${plan.board.name} — منطق ${plan.board.logic}`);
    lines.push('');
    if (plan.features.length) {
        lines.push('فهمت من كلامك:');
        lines.push(plan.features.map((feature) => feature.label).join(' · '));
        lines.push('');
    }
    lines.push('المكونات:');
    plan.parts.forEach((line, i) => {
        const p = line.part;
        const spec = p.v === '—' ? '' : ` — ${p.v} — ${p.iMa} مللي أمبير`;
        lines.push(`${i + 1}) ${p.ar} × ${line.qty} — ${line.role}${spec} — ${p.price * line.qty} ج.م (تقديري)`);
    });
    lines.push('');
    lines.push('القراءات والقرارات:');
    for (const reading of plan.readings) {
        lines.push(`- ${reading.label}: من ${reading.min} لـ${reading.max} ${reading.unit}`);
    }
    for (const rule of plan.rules) {
        const sensor = plan.readings.find((reading) => reading.key === rule.sensorKey);
        const sensorLabel = sensor ? sensor.label : rule.sensorKey;
        lines.push(`- ${rule.label}: ${rule.on} لما ${sensorLabel} ${rule.op === '>' ? 'تعدّي' : 'تقل عن'} ${rule.threshold}`);
    }
    lines.push('');
    lines.push('التوصيل بِن بِن:');
    for (const row of plan.signalRows) {
        lines.push(`${row.boardPin} → ${row.partName} · ${row.partPin} (${row.kind})${row.note ? ' — ' + row.note : ''}`);
    }
    for (const row of plan.powerRows) {
        lines.push(`${row.boardPin} → ${row.partName} · ${row.partPin} (${row.kind})`);
    }
    lines.push('');
    lines.push('الخطوات:');
    plan.steps.forEach((step, i) => lines.push(`${i + 1}. ${step}`));
    lines.push('');
    lines.push('الكفاءة:');
    lines.push(`التيار وقت التشغيل: ${plan.currentActive} مللي أمبير`);
    lines.push(`التيار وقت السكون: ${plan.currentIdle} مللي أمبير`);
    lines.push(`التغذية: ${eff.batteryLabel}`);
    if (eff.plugIn) {
        lines.push('العمر على البطارية: مش متاح، المشروع على الكهرباء.');
    } else {
        lines.push(`العمر على البطارية: ${formatHours(eff.activeHours)} في التشغيل، ${formatHours(eff.idleHours)} في السكون (بحساب ٨٠٪ من سعة البطارية).`);
    }
    lines.push(`التكلفة التقديرية: ${plan.cost} ج.م (من غير شحن).`);
    lines.push(`درجة التعقيد: ${plan.complexity.label}.`);
    lines.push('');
    lines.push('الكود:');
    lines.push(plan.code.trim());
    lines.push('');
    if (plan.warnings.length || plan.notes.length) {
        lines.push('تحذيرات وملاحظات:');
        for (const item of plan.warnings) lines.push(`- ${item}`);
        for (const item of plan.notes) lines.push(`- ${item}`);
        lines.push('');
    }
    lines.push('افتراضات:');
    for (const item of plan.assumptions) lines.push(`- ${item}`);
    lines.push('');
    lines.push('اتولّد بمحرك قواعد Hardware Builder — مش موديل ذكاء اصطناعي.');
    return lines.join('\n');
}
