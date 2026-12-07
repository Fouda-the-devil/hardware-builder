import type { Plan } from './plan';
import type { Part } from './parts';

const W = 720;
const H = 520;

const SIGNAL = ['#c2410c', '#0f766e', '#6d28d9', '#0369a1', '#be123c', '#4d7c0f'];
const POWER = '#c0392b';
const GND = '#2f2f33';

function esc(t: string): string {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

type Spot = { key: string; label: string; x: number; y: number };

function short(part: Part): string {
    const w = part.ar.split(' ');
    const base = w.length > 2 ? w.slice(0, 2).join(' ') : part.ar;
    return base.length > 22 ? base.slice(0, 21) + '…' : base;
}

function powerPin(plan: Plan): string {
    return plan.board.id === 'esp32' ? '3V3' : '5V';
}

/* ---------- أشكال القطع ---------- */
function arduinoArt(plan: Plan, x: number, y: number, w: number, h: number, pins: string[]): string {
    const g: string[] = [];
    g.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="#0f7a52" stroke="#0a5c3d"/>');
    g.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="url(#boardShade)" opacity="0.25"/>');
    // هيدرات
    g.push('<rect x="' + (x + 26) + '" y="' + (y - 9) + '" width="' + (w - 120) + '" height="18" rx="3" fill="#1c1c1f"/>');
    g.push('<rect x="' + (x + 26) + '" y="' + (y + h - 9) + '" width="' + (w - 120) + '" height="18" rx="3" fill="#1c1c1f"/>');
    for (let i = 0; i < 10; i += 1) {
        const px = x + 34 + i * ((w - 136) / 9);
        g.push('<circle cx="' + px + '" cy="' + (y) + '" r="2.2" fill="#3b3b40"/>');
        g.push('<circle cx="' + px + '" cy="' + (y + h) + '" r="2.2" fill="#3b3b40"/>');
    }
    // USB ومقبس التغذية
    g.push('<rect x="' + (x - 8) + '" y="' + (y + 24) + '" width="18" height="30" rx="3" fill="#b9bcc2" stroke="#8d9096"/>');
    g.push('<circle cx="' + (x - 2) + '" cy="' + (y + h - 24) + '" r="10" fill="#1c1c1f"/>');
    // شيب
    g.push('<rect x="' + (x + w * 0.36) + '" y="' + (y + h * 0.42) + '" width="70" height="26" rx="3" fill="#1c1c1f"/>');
    // مطبوعات
    g.push('<text x="' + (x + w - 16) + '" y="' + (y + 20) + '" text-anchor="end" font-size="11" fill="#d8f3e5" opacity="0.9">' + esc(plan.board.name) + '</text>');
    g.push('<text x="' + (x + 22) + '" y="' + (y + h - 16) + '" font-size="9" fill="#bfe6d2" opacity="0.8" direction="ltr">' + esc(pins.slice(0, 5).join(' · ')) + '</text>');
    return g.join('');
}

function pirArt(x: number, y: number): string {
    return [
        '<rect x="' + x + '" y="' + y + '" width="86" height="66" rx="6" fill="#1f4f8a" stroke="#163a66"/>',
        '<circle cx="' + (x + 43) + '" cy="' + (y + 30) + '" r="24" fill="#f4f4f2" stroke="#d5d5cf"/>',
        '<circle cx="' + (x + 43) + '" cy="' + (y + 30) + '" r="17" fill="#e9e9e4"/>',
        '<circle cx="' + (x + 43) + '" cy="' + (y + 30) + '" r="7" fill="#cfcfc8"/>',
        '<rect x="' + (x + 30) + '" y="' + (y + 54) + '" width="26" height="6" rx="3" fill="#c9cbd0"/>',
    ].join('');
}

function lcdArt(x: number, y: number): string {
    const g: string[] = [];
    g.push('<rect x="' + x + '" y="' + y + '" width="128" height="76" rx="6" fill="#1f4f8a" stroke="#163a66"/>');
    g.push('<rect x="' + (x + 10) + '" y="' + (y + 12) + '" width="108" height="40" rx="3" fill="#2f7d5b"/>');
    g.push('<text x="' + (x + 64) + '" y="' + (y + 30) + '" text-anchor="middle" font-size="9" fill="#d6f5e4" direction="ltr">Welcome Home!</text>');
    g.push('<text x="' + (x + 64) + '" y="' + (y + 44) + '" text-anchor="middle" font-size="9" fill="#bfe6d2" direction="ltr">16x2 I2C</text>');
    g.push('<rect x="' + (x + 4) + '" y="' + (y + 60) + '" width="120" height="12" rx="2" fill="#163a66"/>');
    return g.join('');
}

function relayArt(x: number, y: number): string {
    return [
        '<rect x="' + x + '" y="' + y + '" width="104" height="70" rx="6" fill="#1f4f8a" stroke="#163a66"/>',
        '<rect x="' + (x + 12) + '" y="' + (y + 10) + '" width="52" height="40" rx="3" fill="#2b6cb0" stroke="#1c4e80"/>',
        '<text x="' + (x + 38) + '" y="' + (y + 34) + '" text-anchor="middle" font-size="8" fill="#e6f0fa" direction="ltr">RELAY</text>',
        '<rect x="' + (x + 74) + '" y="' + (y + 10) + '" width="22" height="50" rx="2" fill="#2f7d5b"/>',
        '<circle cx="' + (x + 85) + '" cy="' + (y + 20) + '" r="3" fill="#c9cbd0"/><circle cx="' + (x + 85) + '" cy="' + (y + 34) + '" r="3" fill="#c9cbd0"/><circle cx="' + (x + 85) + '" cy="' + (y + 48) + '" r="3" fill="#c9cbd0"/>',
    ].join('');
}

function servoArt(x: number, y: number): string {
    return [
        '<rect x="' + (x + 14) + '" y="' + (y + 6) + '" width="58" height="46" rx="5" fill="#2b6cb0" stroke="#1c4e80"/>',
        '<rect x="' + x + '" y="' + (y + 22) + '" width="86" height="14" rx="3" fill="#1f4f8a"/>',
        '<circle cx="' + (x + 43) + '" cy="' + (y + 10) + '" r="9" fill="#e9e9e4" stroke="#c9cbd0"/>',
        '<rect x="' + (x + 38) + '" y="' + (y - 10) + '" width="10" height="22" rx="3" fill="#e9e9e4" stroke="#c9cbd0"/>',
    ].join('');
}

function pumpArt(x: number, y: number): string {
    return [
        '<rect x="' + x + '" y="' + (y + 12) + '" width="70" height="46" rx="8" fill="#6b6f76" stroke="#4c5057"/>',
        '<circle cx="' + (x + 35) + '" cy="' + (y + 35) + '" r="16" fill="#8b8f96"/>',
        '<rect x="' + (x + 70) + '" y="' + (y + 26) + '" width="26" height="12" rx="4" fill="#b9bcc2"/>',
        '<rect x="' + (x + 10) + '" y="' + (y + 4) + '" width="16" height="10" rx="2" fill="#c0392b"/>',
    ].join('');
}

function lampArt(x: number, y: number): string {
    return [
        '<circle cx="' + (x + 32) + '" cy="' + (y + 26) + '" r="22" fill="#f6e3a1" stroke="#d9c07a"/>',
        '<rect x="' + (x + 26) + '" y="' + (y + 46) + '" width="12" height="14" rx="2" fill="#9aa0a6"/>',
        '<path d="M ' + (x + 12) + ' ' + (y + 26) + ' q 6 -12 20 -12" stroke="#fff6cf" fill="none" stroke-width="2"/>',
    ].join('');
}

function soilArt(x: number, y: number): string {
    return [
        '<rect x="' + x + '" y="' + (y + 10) + '" width="46" height="30" rx="4" fill="#1f4f8a" stroke="#163a66"/>',
        '<rect x="' + (x + 12) + '" y="' + (y + 40) + '" width="6" height="34" rx="2" fill="#b9bcc2"/>',
        '<rect x="' + (x + 28) + '" y="' + (y + 40) + '" width="6" height="34" rx="2" fill="#b9bcc2"/>',
    ].join('');
}

function ultrasonicArt(x: number, y: number): string {
    return [
        '<rect x="' + x + '" y="' + y + '" width="92" height="46" rx="4" fill="#1f4f8a" stroke="#163a66"/>',
        '<circle cx="' + (x + 26) + '" cy="' + (y + 23) + '" r="15" fill="#c9cbd0" stroke="#9aa0a6"/>',
        '<circle cx="' + (x + 66) + '" cy="' + (y + 23) + '" r="15" fill="#c9cbd0" stroke="#9aa0a6"/>',
    ].join('');
}

function ledArt(x: number, y: number): string {
    return [
        '<rect x="' + (x + 22) + '" y="' + (y + 30) + '" width="6" height="20" rx="2" fill="#9aa0a6"/>',
        '<rect x="' + (x + 34) + '" y="' + (y + 30) + '" width="6" height="20" rx="2" fill="#9aa0a6"/>',
        '<path d="M ' + (x + 8) + ' ' + (y + 32) + ' a 24 24 0 0 1 46 0 z" fill="#e05a4a" stroke="#c0463a"/>',
        '<path d="M ' + (x + 14) + ' ' + (y + 22) + ' a 16 16 0 0 1 20 -6" stroke="#ffd9d2" fill="none" stroke-width="3" stroke-linecap="round"/>',
        '<rect x="' + (x + 18) + '" y="' + (y + 44) + '" width="20" height="6" rx="2" fill="#c9cbd0"/>',
    ].join('');
}

function buzzerArt(x: number, y: number): string {
    return [
        '<rect x="' + x + '" y="' + (y + 8) + '" width="58" height="44" rx="6" fill="#1f4f8a" stroke="#163a66"/>',
        '<circle cx="' + (x + 29) + '" cy="' + (y + 28) + '" r="16" fill="#1c1c1f"/>',
        '<circle cx="' + (x + 29) + '" cy="' + (y + 28) + '" r="4" fill="#4a4a50"/>',
    ].join('');
}

function genericArt(x: number, y: number, label: string): string {
    return [
        '<rect x="' + x + '" y="' + y + '" width="96" height="58" rx="6" fill="#1f4f8a" stroke="#163a66"/>',
        '<rect x="' + (x + 30) + '" y="' + (y + 16) + '" width="36" height="26" rx="2" fill="#1c1c1f"/>',
        '<text x="' + (x + 48) + '" y="' + (y + 50) + '" text-anchor="middle" font-size="8" fill="#dbe7f5">' + esc(label.slice(0, 12)) + '</text>',
    ].join('');
}

function partArt(part: Part, x: number, y: number): { art: string; w: number; h: number } {
    const k = (part.key + ' ' + part.en + ' ' + part.ar).toLowerCase();
    if (/pir|حركة/.test(k)) return { art: pirArt(x, y), w: 86, h: 66 };
    if (/lcd|شاشة/.test(k)) return { art: lcdArt(x, y), w: 128, h: 76 };
    if (/relay|ريليه/.test(k)) return { art: relayArt(x, y), w: 104, h: 70 };
    if (/servo|سيرفو/.test(k)) return { art: servoArt(x, y), w: 96, h: 70 };
    if (/pump|مضخة/.test(k)) return { art: pumpArt(x, y), w: 96, h: 70 };
    if (/lamp|لمبة/.test(k)) return { art: lampArt(x, y), w: 64, h: 64 };
    if (/soil|تربة|water|ماء/.test(k)) return { art: soilArt(x, y), w: 52, h: 78 };
    if (/ultrasonic|مسافة/.test(k)) return { art: ultrasonicArt(x, y), w: 92, h: 46 };
    if (/led|ليد/.test(k)) return { art: ledArt(x, y), w: 62, h: 52 };
    if (/buzzer|بازر|صفارة/.test(k)) return { art: buzzerArt(x, y), w: 58, h: 52 };
    return { art: genericArt(x, y, short(part)), w: 96, h: 58 };
}

/* ---------- المشهد ---------- */
const BX = 26;
const BY = 250;
const BW = 668;
const BH = 250;
const BOARD_W = 330;
const BOARD_H = 156;
const BOARD_X = (W - BOARD_W) / 2;
const BOARD_Y = 32;
const RAIL_Y = BY + 26;
const PART_TOP = BY + 108;

export function buildRealistic(plan: Plan, active = ''): { svg: string; parts: number } {
    const pPin = powerPin(plan);
    const signalPins = plan.signalRows.map((row) => row.boardPin);
    const out: string[] = [];

    out.push('<defs>');
    out.push('<linearGradient id="pcbShade" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="1" stop-color="#000000" stop-opacity="0.14"/></linearGradient>');
    out.push('<linearGradient id="boardShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#000000"/></linearGradient>');
    out.push('<linearGradient id="boardTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#faf7ef"/><stop offset="1" stop-color="#eae4d6"/></linearGradient>');
    out.push('</defs>');

    /* البريدبورد */
    out.push('<rect x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + BH + '" rx="16" fill="url(#boardTop)" stroke="#d9d2c2"/>');
    out.push('<rect x="' + (BX + 14) + '" y="' + (BY + 14) + '" width="' + (BW - 28) + '" height="' + (BH - 28) + '" rx="10" fill="none" stroke="#e3ddcf"/>');
    // خطوط التغذية
    out.push('<line x1="' + (BX + 26) + '" y1="' + RAIL_Y + '" x2="' + (BX + BW - 26) + '" y2="' + RAIL_Y + '" stroke="#e3b7b1" stroke-width="2.4" stroke-linecap="round"/>');
    out.push('<line x1="' + (BX + 26) + '" y1="' + (RAIL_Y + 18) + '" x2="' + (BX + BW - 26) + '" y2="' + (RAIL_Y + 18) + '" stroke="#b9c3d6" stroke-width="2.4" stroke-linecap="round"/>');
    out.push('<text x="' + (BX + 26) + '" y="' + (RAIL_Y - 7) + '" font-size="9" fill="#c08a83" direction="ltr">+</text>');
    out.push('<text x="' + (BX + 26) + '" y="' + (RAIL_Y + 34) + '" font-size="9" fill="#8895ab" direction="ltr">−</text>');
    // نقر البريدبورد
    const cols = 30;
    const rows = 9;
    const holeX0 = BX + 46;
    const holeDX = 19.5;
    const holeY0 = BY + 96;
    const holeDY = 19;
    for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
            out.push('<circle cx="' + (holeX0 + c * holeDX).toFixed(1) + '" cy="' + (holeY0 + r * holeDY) + '" r="2" fill="#dcd5c4"/>');
        }
    }
    for (let r = 0; r < rows; r += 1) {
        out.push('<text x="' + (BX + 34) + '" y="' + (holeY0 + r * holeDY + 3) + '" font-size="7" fill="#c3bbaa" direction="ltr">' + String.fromCharCode(97 + r) + '</text>');
    }
    for (let c = 0; c < cols; c += 5) {
        out.push('<text x="' + (holeX0 + c * holeDX).toFixed(1) + '" y="' + (BY + 78) + '" text-anchor="middle" font-size="7" fill="#c3bbaa" direction="ltr">' + (c + 1) + '</text>');
    }

    /* ترتيب القطع حسب ترتيب البِنات لتقليل تقاطع الأسلاك */
    const ordered = plan.parts
        .filter((line) => line.part.cat !== 'passive' && line.part.cat !== 'power')
        .map((line, index) => {
            const idxs = plan.signalRows
                .filter((row) => row.partKey === line.part.key)
                .map((row) => signalPins.indexOf(row.boardPin))
                .filter((v) => v >= 0);
            return { line, index, first: idxs.length ? Math.min.apply(null, idxs) : 999 };
        })
        .sort((a, b) => (a.first - b.first) || (a.index - b.index));

    const count = Math.max(ordered.length, 1);
    const areaX = BX + 30;
    const areaW = BW - 60;
    const cellW = areaW / count;
    const pinX = (i: number): number => {
        const usable = BOARD_W - 90;
        const step = signalPins.length > 1 ? usable / (signalPins.length - 1) : 0;
        return BOARD_X + 45 + i * step;
    };

    /* البورد */
    out.push('<g class="hw-part" data-part="__board" opacity="' + (active && active !== '__board' ? '0.55' : '1') + '">');
    out.push(arduinoArt(plan, BOARD_X, BOARD_Y, BOARD_W, BOARD_H, signalPins));
    out.push('</g>');

    /* تغذية البورد للخطوط */
    out.push('<path d="M ' + (BOARD_X + 34) + ' ' + (BOARD_Y + BOARD_H + 6) + ' C ' + (BOARD_X + 34) + ' ' + (RAIL_Y - 34) + ', ' + (BX + 90) + ' ' + (RAIL_Y - 26) + ', ' + (BX + 90) + ' ' + RAIL_Y + '" fill="none" stroke="' + POWER + '" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>');
    out.push('<path d="M ' + (BOARD_X + 22) + ' ' + (BOARD_Y + BOARD_H + 6) + ' C ' + (BOARD_X + 22) + ' ' + (RAIL_Y - 20) + ', ' + (BX + 76) + ' ' + (RAIL_Y - 12) + ', ' + (BX + 76) + ' ' + (RAIL_Y + 18) + '" fill="none" stroke="' + GND + '" stroke-width="2.4" stroke-linecap="round" opacity="0.6"/>');

    /* القطع على البريدبورد */
    ordered.forEach((item, slot) => {
        const line = item.line;
        const art = partArt(line.part, 0, 0);
        const cellX = areaX + slot * cellW;
        const scale = art.w > cellW - 12 ? (cellW - 12) / art.w : 1;
        const drawW = art.w * scale;
        const drawX = cellX + (cellW - drawW) / 2;
        const drawY = PART_TOP;
        const dim = active && active !== line.part.key;

        // أسلاك الإشارة
        const rowsFor = plan.signalRows.filter((row) => row.partKey === line.part.key);
        rowsFor.forEach((row, i) => {
            const pi = signalPins.indexOf(row.boardPin);
            const sx = pi >= 0 ? pinX(pi) : BOARD_X + 45;
            const tx = drawX + (i + 1) * (drawW / (rowsFor.length + 1));
            const ty = drawY - 2;
            const color = SIGNAL[(item.index + i) % SIGNAL.length];
            out.push('<path class="hw-wire" data-part="' + line.part.key + '" d="M ' + sx + ' ' + (BOARD_Y + BOARD_H + 8) + ' C ' + sx + ' ' + (BOARD_Y + BOARD_H + 70) + ', ' + tx + ' ' + (ty - 54) + ', ' + tx + ' ' + ty + '" fill="none" stroke="' + color + '" stroke-width="3" stroke-linecap="round" opacity="' + (dim ? '0.1' : '0.95') + '"/>');
            out.push('<text x="' + sx + '" y="' + (BOARD_Y + BOARD_H + 22) + '" text-anchor="middle" font-size="10" fill="' + color + '" direction="ltr" paint-order="stroke" stroke="#f7f5ef" stroke-width="3.2">' + esc(row.boardPin) + '</text>');
            out.push('<text x="' + tx + '" y="' + (ty - 8) + '" text-anchor="middle" font-size="9" fill="' + color + '" direction="ltr" paint-order="stroke" stroke="#f3efe3" stroke-width="3">' + esc(row.partPin) + '</text>');
        });

        // تغذية وأرضي
        if (!line.part.ext) {
            out.push('<line x1="' + (drawX + 6) + '" y1="' + RAIL_Y + '" x2="' + (drawX + 6) + '" y2="' + (drawY - 2) + '" stroke="' + POWER + '" stroke-width="2" stroke-dasharray="5 3" opacity="' + (dim ? '0.08' : '0.55') + '"/>');
            out.push('<line x1="' + (drawX + drawW - 6) + '" y1="' + (RAIL_Y + 18) + '" x2="' + (drawX + drawW - 6) + '" y2="' + (drawY - 2) + '" stroke="' + GND + '" stroke-width="2" stroke-dasharray="5 3" opacity="' + (dim ? '0.08' : '0.45') + '"/>');
        }

        out.push('<g class="hw-part" data-part="' + line.part.key + '" opacity="' + (dim ? '0.3' : '1') + '">');
        out.push('<g transform="translate(' + drawX.toFixed(1) + ',' + drawY + ') scale(' + scale.toFixed(3) + ')">' + art.art + '</g>');
        out.push('</g>');
        out.push('<text x="' + (drawX + drawW / 2).toFixed(1) + '" y="' + (drawY + art.h * scale + 16) + '" text-anchor="middle" font-size="11" fill="' + (dim ? '#b3ada1' : '#514c44') + '">' + esc(short(line.part)) + '</text>');
    });

    out.push('<text x="' + BX + '" y="18" font-size="10" fill="#9a9285" direction="ltr">' + esc(pPin + ' · GND') + '</text>');

    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" class="hw-real-svg" role="img" aria-label="تركيب ' + esc(plan.title) + '">' + out.join('') + '</svg>';
    return { svg, parts: ordered.length };
}
