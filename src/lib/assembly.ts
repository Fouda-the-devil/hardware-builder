import type { Plan } from './plan';
import type { Part } from './parts';

export type StepArt = 'board' | 'power' | 'sensor' | 'relay' | 'display' | 'motor' | 'code' | 'wire';

export type AssemblyStep = { n: number; title: string; detail: string; art: StepArt };

const W = 360;
const PAD = 8;
const COL = 158;
const CARD_H = 52;
const CARD_GAP = 10;
const BAR_H = 56;
const LANE = 22;

const SIGNAL_COLORS = ['#0f766e', '#c2410c', '#6d28d9', '#0369a1', '#be123c', '#4d7c0f'];
const POWER = '#c0392b';
const GND = '#3f3f46';

function shortName(part: Part): string {
    const words = part.ar.split(' ');
    const base = words.length > 2 ? words.slice(0, 2).join(' ') : part.ar;
    return base.length > 20 ? base.slice(0, 19) + '…' : base;
}

function powerPin(plan: Plan): string {
    return plan.board.id === 'esp32' ? '3V3' : '5V';
}

function esc(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

type Side = 'in' | 'out';

type CardInfo = { key: string; label: string; side: Side; x: number; y: number; pins: { pin: string; color: string; kind: 'signal' | 'power' | 'gnd' }[] };

export function buildAssembly(plan: Plan): { svg: string; wires: number; cards: number; height: number } {
    const pPin = powerPin(plan);
    const signalFor = (key: string, label: string) => plan.signalRows.filter((row) => row.partKey === key || (label && row.partName.includes(label)));

    const ordered = [...plan.parts].sort((a, b) => {
        const rank = (cat: string) => (cat === 'sensor' ? 0 : cat === 'display' ? 1 : cat === 'module' ? 2 : 3);
        return rank(a.part.cat) - rank(b.part.cat);
    });

    const pinOrder: string[] = [];
    const addPin = (pin: string) => {
        if (pin && !pinOrder.includes(pin)) pinOrder.push(pin);
    };
    for (const row of plan.signalRows) addPin(row.boardPin);

    const cards: CardInfo[] = ordered.map((line, index) => {
        const rows = signalFor(line.part.key, shortName(line.part));
        const pins: CardInfo['pins'] = [];
        rows.forEach((row, i) => pins.push({ pin: row.boardPin, color: SIGNAL_COLORS[i % SIGNAL_COLORS.length], kind: 'signal' }));
        if (!line.part.ext && line.part.cat !== 'power') {
            pins.push({ pin: pPin, color: POWER, kind: 'power' });
            pins.push({ pin: 'GND', color: GND, kind: 'gnd' });
        }
        const col = index % 2 === 0 ? 0 : 1;
        const row = Math.floor(index / 2);
        return {
            key: line.part.key,
            label: shortName(line.part),
            side: col === 0 ? 'out' : 'in',
            x: col === 0 ? PAD : W - PAD - COL,
            y: 112 + row * (CARD_H + CARD_GAP),
            pins,
        };
    });

    const rows = Math.ceil(cards.length / 2);
    const height = 112 + rows * (CARD_H + CARD_GAP) + 22;

    const barY = 12;
    const barX = PAD;
    const barW = W - PAD * 2;
    const pinCount = Math.max(pinOrder.length, 1);
    const pinX = (pin: string): number => {
        const index = pinOrder.indexOf(pin);
        if (index < 0) return barX + barW / 2;
        const usable = barW - 40;
        const step = pinCount > 1 ? usable / (pinCount - 1) : 0;
        return barX + 20 + index * step;
    };
    const pinY = barY + BAR_H;

    const out: string[] = [];
    out.push('<rect x="0" y="0" width="' + W + '" height="' + height + '" fill="none"/>');

    // قضيب تغذية وأرضي أفقيين تحت البورد
    const busY = pinY + LANE;
    out.push('<line x1="' + (barX + 6) + '" y1="' + busY + '" x2="' + (barX + barW - 6) + '" y2="' + busY + '" stroke="' + POWER + '" stroke-width="1.6" opacity="0.7"/>');
    out.push('<line x1="' + (barX + 6) + '" y1="' + (busY + 6) + '" x2="' + (barX + barW - 6) + '" y2="' + (busY + 6) + '" stroke="' + GND + '" stroke-width="1.6" opacity="0.55"/>');
    out.push('<text x="' + (barX + barW - 2) + '" y="' + (busY - 4) + '" text-anchor="end" font-size="8" fill="' + POWER + '" direction="ltr">' + esc(pPin) + '</text>');
    out.push('<text x="' + (barX + barW - 2) + '" y="' + (busY + 16) + '" text-anchor="end" font-size="8" fill="' + GND + '" direction="ltr">GND</text>');

    let wireCount = 0;
    for (const card of cards) {
        const cx = card.x + COL / 2;
        for (const item of card.pins) {
            if (item.kind === 'signal') {
                const sx = pinX(item.pin);
                out.push('<path d="M ' + sx + ' ' + pinY + ' C ' + sx + ' ' + (pinY + 16) + ', ' + cx + ' ' + (card.y - 18) + ', ' + cx + ' ' + card.y + '" fill="none" stroke="' + item.color + '" stroke-width="2.2" stroke-linecap="round"/>');
                out.push('<circle cx="' + cx + '" cy="' + (card.y + 2) + '" r="3" fill="' + item.color + '"/>');
                wireCount += 1;
            } else {
                const by = item.kind === 'power' ? busY : busY + 6;
                out.push('<line x1="' + (cx + (item.kind === 'power' ? -6 : 6)) + '" y1="' + by + '" x2="' + (cx + (item.kind === 'power' ? -6 : 6)) + '" y2="' + (card.y + 4) + '" stroke="' + item.color + '" stroke-width="1.2" opacity="0.6"/>');
            }
        }
    }

    // البطاقات
    for (const card of cards) {
        out.push('<rect x="' + card.x + '" y="' + card.y + '" width="' + COL + '" height="' + CARD_H + '" rx="10" fill="#f6f4ef" stroke="#d9d4c9"/>');
        out.push('<text x="' + (card.x + COL / 2) + '" y="' + (card.y + 21) + '" text-anchor="middle" font-size="11" fill="#3f3a34">' + esc(card.label) + '</text>');
        const pinsText = card.pins.map((item) => item.pin).join(' · ');
        out.push('<text x="' + (card.x + COL / 2) + '" y="' + (card.y + 38) + '" text-anchor="middle" font-size="9" fill="#6f6a62" direction="ltr">' + esc(pinsText || '—') + '</text>');
    }

    // البورد
    out.push('<rect x="' + barX + '" y="' + barY + '" width="' + barW + '" height="' + BAR_H + '" rx="12" fill="#e8f3f1" stroke="#0f766e"/>');
    out.push('<text x="' + (W / 2) + '" y="' + (barY + 22) + '" text-anchor="middle" font-size="11" fill="#0f5f59">' + esc(plan.board.name) + '</text>');
    out.push('<text x="' + (W / 2) + '" y="' + (barY + 36) + '" text-anchor="middle" font-size="8" fill="#0f5f59">' + esc(plan.board.logic) + '</text>');

    for (const pin of pinOrder) {
        const x = pinX(pin);
        out.push('<circle cx="' + x + '" cy="' + pinY + '" r="3" fill="#0f766e"/>');
        out.push('<text x="' + x + '" y="' + (pinY + 13) + '" text-anchor="middle" font-size="8" fill="#0f5f59" direction="ltr">' + esc(pin) + '</text>');
    }

    const legendY = height - 4;
    out.push('<circle cx="' + (W - 8) + '" cy="' + (legendY - 3) + '" r="3" fill="' + POWER + '"/><text x="' + (W - 14) + '" y="' + legendY + '" text-anchor="end" font-size="8" fill="#6b655c">تغذية</text>');
    out.push('<circle cx="' + (W - 56) + '" cy="' + (legendY - 3) + '" r="3" fill="' + GND + '"/><text x="' + (W - 62) + '" y="' + legendY + '" text-anchor="end" font-size="8" fill="#6b655c">أرضي</text>');
    out.push('<circle cx="' + (W - 104) + '" cy="' + (legendY - 3) + '" r="3" fill="' + SIGNAL_COLORS[0] + '"/><text x="' + (W - 110) + '" y="' + legendY + '" text-anchor="end" font-size="8" fill="#6b655c">إشارة</text>');

    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + height + '" width="100%" role="img" aria-label="رسمة تركيب ' + esc(plan.title) + '">' + out.join('') + '</svg>';
    return { svg, wires: wireCount, cards: cards.length, height };
}

export function assemblySteps(plan: Plan): AssemblyStep[] {
    const steps: AssemblyStep[] = [];
    let n = 1;
    steps.push({
        n: n++,
        title: 'حط البورد',
        detail: 'ثبّت ' + plan.board.name + ' على قاعدة أو بورد تجارب، وخلي البِنات الرقمية ناحية واحدة عشان التوصيل يبقى مرتب.',
        art: 'board',
    });
    steps.push({
        n: n++,
        title: 'وصّل التغذية والأرضي',
        detail: 'وصّل ' + powerPin(plan) + ' و GND من البورد لكل مكوّن محتاج تغذية. الأرضي المشترك قبل أي إشارة.',
        art: 'power',
    });

    const ordered = [...plan.parts].sort((a, b) => {
        const rank = (cat: string) => (cat === 'sensor' ? 0 : cat === 'display' ? 1 : cat === 'module' ? 2 : 3);
        return rank(a.part.cat) - rank(b.part.cat);
    });

    for (const line of ordered) {
        const rows = plan.signalRows.filter((row) => row.partKey === line.part.key || row.partName.includes(shortName(line.part)));
        const pins = rows.map((row) => row.boardPin).join(' و ');
        const art: StepArt = line.part.cat === 'sensor' ? 'sensor' : line.part.cat === 'display' ? 'display' : /ريليه|relay/i.test(line.part.en + line.part.ar) ? 'relay' : line.part.cat === 'module' ? 'relay' : 'motor';
        const where = pins ? 'وصّل ' + pins + ' من البورد' : 'وصّل طرف الإشارة';
        steps.push({
            n: n++,
            title: 'ركّب ' + shortName(line.part),
            detail: where + ' بطرف ' + (rows[0] && rows[0].partPin ? rows[0].partPin : 'الإشارة') + ' في ' + line.part.ar + '. ' + (line.part.note ? line.part.note + '.' : ''),
            art,
        });
    }

    steps.push({
        n: n++,
        title: 'ارفع الكود',
        detail: 'افتح Arduino IDE، اختار البورد والمنفذ، وارفع الكود من تاب «الكود». راجع الحدود في أول الكود قبل الرفع.',
        art: 'code',
    });
    return steps;
}

export function stepArtSvg(kind: StepArt): string {
    const s = (body: string) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="100%" height="100%" role="img">' + body + '</svg>';
    switch (kind) {
        case 'board':
            return s('<rect x="9" y="14" width="30" height="20" rx="4" fill="#0f766e" opacity="0.16" stroke="#0f766e"/><circle cx="15" cy="20" r="1.6" fill="#0f766e"/><circle cx="21" cy="20" r="1.6" fill="#0f766e"/><circle cx="27" cy="20" r="1.6" fill="#0f766e"/><rect x="14" y="26" width="20" height="4" rx="2" fill="#0f766e" opacity="0.5"/>');
        case 'power':
            return s('<path d="M14 16 h20 v6 h-20z" fill="#c0392b" opacity="0.18" stroke="#c0392b"/><path d="M24 24 v10" stroke="#c0392b" stroke-width="2"/><path d="M18 34 h12" stroke="#3f3f46" stroke-width="2"/><path d="M12 20 h4 M32 20 h4" stroke="#c0392b" stroke-width="2"/>');
        case 'sensor':
            return s('<rect x="14" y="18" width="20" height="14" rx="3" fill="#0f766e" opacity="0.16" stroke="#0f766e"/><path d="M34 25 q6 -6 0 -10 M34 25 q6 6 0 10" stroke="#0f766e" fill="none" stroke-width="1.6"/>');
        case 'relay':
            return s('<rect x="12" y="16" width="24" height="18" rx="3" fill="#b45309" opacity="0.16" stroke="#b45309"/><path d="M18 30 v-8 h8" stroke="#b45309" fill="none" stroke-width="1.8"/><circle cx="18" cy="30" r="2" fill="#b45309"/><circle cx="30" cy="20" r="2" fill="#b45309"/>');
        case 'display':
            return s('<rect x="9" y="15" width="30" height="18" rx="3" fill="#0369a1" opacity="0.16" stroke="#0369a1"/><path d="M13 21 h8 M13 26 h14" stroke="#0369a1" stroke-width="1.6"/>');
        case 'motor':
            return s('<circle cx="24" cy="24" r="10" fill="#7c3aed" opacity="0.14" stroke="#7c3aed"/><path d="M24 17 v14 M17 24 h14" stroke="#7c3aed" stroke-width="1.6"/>');
        default:
            return s('<rect x="10" y="14" width="28" height="20" rx="3" fill="#3f3a34" opacity="0.12" stroke="#3f3a34"/><path d="M18 20 l-4 4 4 4 M30 20 l4 4 -4 4" stroke="#3f3a34" fill="none" stroke-width="1.8"/>');
    }
}
