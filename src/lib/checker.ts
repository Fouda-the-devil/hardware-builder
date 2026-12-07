import type { Board } from './boards';
import { isPwmPin, pinExists, pinLabel } from './boards';

export type Finding = { level: 'error' | 'warn' | 'ok'; title: string; detail: string };

function stripCommentsAndStrings(src: string): string {
    let out = '';
    let i = 0;
    let state: 'code' | 'line' | 'block' | 'str' | 'char' = 'code';
    while (i < src.length) {
        const c = src[i];
        const n = src[i + 1];
        if (state === 'code') {
            if (c === '/' && n === '/') { state = 'line'; i += 2; continue; }
            if (c === '/' && n === '*') { state = 'block'; i += 2; continue; }
            if (c === '"') { state = 'str'; i += 1; continue; }
            if (c === "'") { state = 'char'; i += 1; continue; }
            out += c;
            i += 1;
            continue;
        }
        if (state === 'line') {
            if (c === '\n') { state = 'code'; out += '\n'; }
            i += 1;
            continue;
        }
        if (state === 'block') {
            if (c === '*' && n === '/') { state = 'code'; i += 2; } else { i += 1; }
            continue;
        }
        if (c === '\\') { i += 2; continue; }
        if ((state === 'str' && c === '"') || (state === 'char' && c === "'")) state = 'code';
        i += 1;
    }
    return out;
}

const PIN_VALUE = /^(A[0-7]|\d{1,2})$/;

function analogCapable(board: Board, pin: string): boolean {
    if (pin.startsWith('A')) return board.analogIn.includes(pin);
    if (board.id === 'esp32') return board.analogIn.includes(pin);
    const n = Number(pin);
    return n >= 14 && n <= board.maxPin;
}

function label(board: Board, pin: string): string {
    return pin.startsWith('A') ? pin : pinLabel(board, pin);
}

export function checkCode(src: string, board: Board): Finding[] {
    const findings: Finding[] = [];
    if (!src.trim()) return findings;

    const includes = Array.from(src.matchAll(/#include\s*[<"]([^>"]+)[>"]/g)).map((m) => m[1]);
    const code = stripCommentsAndStrings(src);

    const open = (code.match(/{/g) || []).length;
    const close = (code.match(/}/g) || []).length;
    if (open !== close) {
        findings.push({ level: 'error', title: 'أقواس مش متممة', detail: `فيه ${open} قوس فتح و${close} قوس قفل. الكود مش هيتجمّع كده.` });
    }
    if (!/void\s+setup\s*\(/.test(code)) {
        findings.push({ level: 'error', title: 'مفيش setup()', detail: 'أي سكتش أردوينو لازم يكون فيه void setup().' });
    }
    if (!/void\s+loop\s*\(/.test(code)) {
        findings.push({ level: 'error', title: 'مفيش loop()', detail: 'أي سكتش أردوينو لازم يكون فيه void loop().' });
    }

    // أسماء البِنات
    const defs: Record<string, string> = {};
    const byPin: Record<string, string[]> = {};
    const defRegex = /(?:const\s+)?(?:unsigned\s+)?(?:int|byte|uint8_t)\s+(\w+)\s*=\s*(A[0-7]|\d{1,2})\s*[;,]/g;
    for (const m of code.matchAll(defRegex)) {
        const name = m[1];
        const value = m[2];
        if (!PIN_VALUE.test(value)) continue;
        const looksLikePin = /pin/i.test(name) || value.startsWith('A') || Number(value) >= 2;
        if (!looksLikePin) continue;
        defs[name] = value;
        byPin[value] = byPin[value] || [];
        if (!byPin[value].includes(name)) byPin[value].push(name);
    }
    for (const m of code.matchAll(/#define\s+(\w+)\s+(A[0-7]|\d{1,2})\b/g)) {
        const name = m[1];
        const value = m[2];
        defs[name] = value;
        byPin[value] = byPin[value] || [];
        if (!byPin[value].includes(name)) byPin[value].push(name);
    }

    const resolve = (token: string): string | null => {
        if (!token) return null;
        if (defs[token]) return defs[token];
        if (PIN_VALUE.test(token)) return token;
        return null;
    };

    const pinModes: Record<string, string[]> = {};
    const uses: Record<string, Set<string>> = {};
    const addUse = (pin: string, kind: string) => {
        uses[pin] = uses[pin] || new Set<string>();
        uses[pin].add(kind);
    };

    for (const m of code.matchAll(/pinMode\s*\(\s*(\w+)\s*,\s*(INPUT_PULLUP|INPUT|OUTPUT)\s*\)/g)) {
        const pin = resolve(m[1]);
        if (!pin) continue;
        pinModes[pin] = pinModes[pin] || [];
        pinModes[pin].push(m[2]);
        addUse(pin, 'pinMode');
    }
    for (const m of code.matchAll(/digitalWrite\s*\(\s*(\w+)/g)) {
        const pin = resolve(m[1]);
        if (pin) addUse(pin, 'digitalWrite');
    }
    for (const m of code.matchAll(/digitalRead\s*\(\s*(\w+)/g)) {
        const pin = resolve(m[1]);
        if (pin) addUse(pin, 'digitalRead');
    }
    for (const m of code.matchAll(/analogRead\s*\(\s*(\w+)/g)) {
        const pin = resolve(m[1]);
        if (!pin) continue;
        addUse(pin, 'analogRead');
        if (!analogCapable(board, pin)) {
            findings.push({ level: 'error', title: `قراءة تماثلية من ${label(board, pin)}`, detail: 'البِن ده مش دخل تماثلي على البورد المختار. على الأونو استخدم A0 إلى A5، وعلى ESP32 استخدم 32 إلى 35.' });
        }
    }
    for (const m of code.matchAll(/analogWrite\s*\(\s*(\w+)/g)) {
        const pin = resolve(m[1]);
        if (!pin) continue;
        addUse(pin, 'analogWrite');
        if (!isPwmPin(board, pin)) {
            findings.push({ level: 'error', title: `PWM على ${label(board, pin)}`, detail: 'البِن ده مش بيدعم analogWrite على البورد المختار. على الأونو PWM متاح على 3 و5 و6 و9 و10 و11.' });
        }
    }
    for (const m of code.matchAll(/pulseIn\s*\(\s*(\w+)/g)) {
        const pin = resolve(m[1]);
        if (pin) addUse(pin, 'pulseIn');
    }
    for (const m of code.matchAll(/tone\s*\(\s*(\w+)/g)) {
        const pin = resolve(m[1]);
        if (pin) addUse(pin, 'tone');
    }

    // بِنات بتديرها مكتبة
    const libPins = new Set<string>();
    for (const m of code.matchAll(/\bDHT\s+\w+\s*\(\s*(\w+)\s*,/g)) {
        const pin = resolve(m[1]);
        if (pin) libPins.add(pin);
    }
    for (const m of code.matchAll(/\.attach\s*\(\s*(\w+)/g)) {
        const pin = resolve(m[1]);
        if (pin) libPins.add(pin);
    }

    for (const pin of Object.keys(byPin)) {
        if (byPin[pin].length > 1) {
            findings.push({
                level: 'error',
                title: `البِن ${label(board, pin)} متعرّف عليه مرتين`,
                detail: `الأسماء ${byPin[pin].join(' و ')} كلها بتشاور على نفس البِن. ده تعارض: أي كتابة على واحد بتأثر على التاني.`,
            });
        }
    }

    for (const pin of Object.keys(pinModes)) {
        const modes = Array.from(new Set(pinModes[pin]));
        if (modes.length > 1) {
            findings.push({ level: 'error', title: `pinMode متعارض على ${label(board, pin)}`, detail: `البِن متظبّط مرة ${modes.join(' ومرة ')}. آخر سطر هو اللي بيكسب، والنتيجة سلوك غريب.` });
        }
    }

    for (const pin of Object.keys(uses)) {
        const kinds = uses[pin];
        if (kinds.has('analogRead') && (kinds.has('digitalWrite') || kinds.has('digitalRead'))) {
            findings.push({ level: 'error', title: `${label(board, pin)} بين قراءة تماثلية ورقمية`, detail: 'نفس البِن مستخدم كدخل تماثلي وكدخل أو خرج رقمي. افصلهم على بِنين.' });
        }
        if (kinds.has('analogWrite') && kinds.has('analogRead')) {
            findings.push({ level: 'error', title: `${label(board, pin)} بين PWM وقراءة تماثلية`, detail: 'مينفعش نفس البِن يطلّع PWM ويقرا تماثلي في نفس الوقت.' });
        }
    }

    const modeSet = new Set(Object.keys(pinModes));
    for (const pin of Object.keys(uses)) {
        const needsMode = uses[pin].has('digitalWrite') || uses[pin].has('digitalRead');
        if (needsMode && !modeSet.has(pin) && !libPins.has(pin)) {
            findings.push({ level: 'warn', title: `${label(board, pin)} من غير pinMode`, detail: 'البِن مستخدم في digitalWrite أو digitalRead من غير ما تحدّد pinMode في setup(). النتيجة بتعتمد على حالة البِن الافتراضية.' });
        }
    }

    for (const pin of Object.keys(uses)) {
        if (!pinExists(board, pin)) {
            findings.push({ level: 'error', title: `${label(board, pin)} مش موجود على البورد`, detail: `البورد المختار ${board.name} ماعندهوش البِن ده. راجع أرقام البِنات.` });
        }
    }

    if (board.id === 'uno' || board.id === 'nano') {
        for (const pin of ['0', '1']) {
            if (uses[pin] || pinModes[pin]) {
                findings.push({ level: 'warn', title: `البِن ${pin} محجوز للسيريال`, detail: 'البِن 0 و1 بيستخدموا في الرفع والسيريال مونيتور. اختار بِن تاني.' });
            }
        }
    }

    const libMap: { test: RegExp; lib: string; name: string }[] = [
        { test: /\bDHT\s+\w+\s*\(/, lib: 'DHT.h', name: 'مكتبة DHT' },
        { test: /\.attach\s*\(/, lib: 'Servo.h', name: 'مكتبة Servo' },
        { test: /LiquidCrystal_I2C/, lib: 'LiquidCrystal_I2C.h', name: 'مكتبة LCD I2C' },
        { test: /Adafruit_SSD1306/, lib: 'Adafruit_SSD1306.h', name: 'مكتبة شاشة OLED' },
        { test: /Wire\./, lib: 'Wire.h', name: 'مكتبة Wire' },
        { test: /OneWire/, lib: 'OneWire.h', name: 'مكتبة OneWire' },
        { test: /DallasTemperature/, lib: 'DallasTemperature.h', name: 'مكتبة DallasTemperature' },
        { test: /WiFi\./, lib: 'WiFi.h', name: 'مكتبة WiFi' },
        { test: /PubSubClient/, lib: 'PubSubClient.h', name: 'مكتبة PubSubClient' },
        { test: /NewPing/, lib: 'NewPing.h', name: 'مكتبة NewPing' },
    ];
    for (const entry of libMap) {
        if (!entry.test.test(code)) continue;
        const has = includes.some((inc) => inc.trim().endsWith(entry.lib));
        if (!has) {
            findings.push({ level: 'error', title: `ناقص #include <${entry.lib}>`, detail: `الكود بيستخدم ${entry.name} من غير ما يعمل include ليها. الإيرور هيظهر وقت التجميع.` });
        }
    }

    if (/Serial\.(print|println|write)/.test(code) && !/Serial\.begin\s*\(/.test(code)) {
        findings.push({ level: 'warn', title: 'Serial من غير Serial.begin', detail: 'بتطبع على السيريال من غير ما تشغّله في setup(). هتطلع حروف بايظة أو مفيش حاجة.' });
    }

    if (!findings.length) {
        findings.push({ level: 'ok', title: 'مفيش مشاكل واضحة', detail: 'الفحص النصّي مالقاش تعارض بِنات ولا مكتبة ناقصة. الفحص ده مش مترجم، فجرّب الرفع على البورد للتأكيد.' });
    }

    const order = { error: 0, warn: 1, ok: 2 } as Record<string, number>;
    return findings.sort((a, b) => order[a.level] - order[b.level]);
}

export function countFindings(findings: Finding[]): { errors: number; warns: number } {
    let errors = 0;
    let warns = 0;
    for (const f of findings) {
        if (f.level === 'error') errors += 1;
        if (f.level === 'warn') warns += 1;
    }
    return { errors, warns };
}
