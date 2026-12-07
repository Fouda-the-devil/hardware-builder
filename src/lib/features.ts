export type FeatureKind = 'sensor' | 'output' | 'display' | 'comms' | 'power';

export type Feature = { id: string; label: string; kind: FeatureKind; matched: string[] };

type Rule = { id: string; label: string; kind: FeatureKind; words: string[] };

const RULES: Rule[] = [
    // حساسات
    { id: 'soil', label: 'حساس رطوبة تربة', kind: 'sensor', words: ['تربة', 'تربه', 'ري', 'نبات', 'زرع', 'سقاية', 'سقايه', 'مزرعة', 'مزرعه', 'soil', 'plant', 'irrigation'] },
    { id: 'dht', label: 'حساس حرارة ورطوبة', kind: 'sensor', words: ['حرارة', 'حراره', 'سخونة', 'سخونه', 'برودة', 'درجة', 'رطوبة', 'رطوبه', 'جو', 'temperature', 'humidity', 'dht', 'thermo'] },
    { id: 'gas', label: 'حساس غاز ودخان', kind: 'sensor', words: ['غاز', 'دخان', 'تسريب', 'co2', 'smoke', 'gas', 'leak'] },
    { id: 'motion', label: 'حساس حركة', kind: 'sensor', words: ['حركة', 'حركه', 'motion', 'pir', 'يعدي', 'طرقة', 'ممر', 'يمر'] },
    { id: 'distance', label: 'حساس مسافة', kind: 'sensor', words: ['مسافة', 'مسافه', 'قرب', 'يقرب', 'بعد', 'distance', 'ultrasonic', 'sr04'] },
    { id: 'light', label: 'حساس ضوء', kind: 'sensor', words: ['ضوء', 'ضوء الشمس', 'ظلام', 'ليل', 'ليلي', 'ليلية', 'معتم', 'ldr', 'lux'] },
    { id: 'flame', label: 'حساس لهب', kind: 'sensor', words: ['لهب', 'حريق', 'النار', 'نيران', 'اشتعال', 'flame', 'fire'] },
    { id: 'water', label: 'حساس مستوى ماء', kind: 'sensor', words: ['خزان', 'مستوى', 'منسوب', 'مية', 'ماء', 'tank', 'water level'] },
    { id: 'rfid', label: 'قارئ كروت RFID', kind: 'sensor', words: ['rfid', 'كارت', 'بطاقة', 'بطاقه', 'قفل', 'tag'] },
    { id: 'keypad', label: 'كيباد أرقام', kind: 'sensor', words: ['كيباد', 'لوحة مفاتيح', 'باسورد', 'كلمة سر', 'رمز', 'keypad', 'password'] },
    { id: 'weight', label: 'خلية وزن', kind: 'sensor', words: ['وزن', 'ميزان', 'كيلو', 'جرام', 'weight', 'scale'] },
    { id: 'current', label: 'حساس تيار', kind: 'sensor', words: ['تيار', 'أمبير', 'امبير', 'استهلاك كهرباء', 'acs712', 'current sensor'] },
    { id: 'counter', label: 'عدّاد أشخاص', kind: 'sensor', words: ['عد', 'عداد', 'عدّاد', 'أشخاص', 'اشخاص', 'زوار', 'زائر', 'counter', 'people'] },
    { id: 'button', label: 'زرار ضغط', kind: 'sensor', words: ['زرار', 'زر', 'ضغط', 'button'] },

    // مخارج
    { id: 'pump', label: 'مضخة ماء', kind: 'output', words: ['مضخة', 'مضخه', 'سقاية', 'سقايه', 'ري', 'يروي', 'روي', 'سقي', 'يسقي', 'pump'] },
    { id: 'valve', label: 'محبس ماء', kind: 'output', words: ['محبس', 'سولينويد', 'valve', 'solenoid'] },
    { id: 'fan', label: 'مروحة', kind: 'output', words: ['مروحة', 'مروحه', 'تبريد', 'شفاط', 'fan', 'cooling', 'exhaust'] },
    { id: 'lamp', label: 'إنارة', kind: 'output', words: ['لمبة', 'لمبه', 'إنارة', 'انارة', 'نور', 'كشاف', 'lamp', 'bulb'] },
    { id: 'buzzer', label: 'بازر إنذار', kind: 'output', words: ['بازر', 'صوت', 'صفارة', 'إنذار', 'انذار', 'buzzer', 'siren'] },
    { id: 'led', label: 'ليد إشارة', kind: 'output', words: ['ليد', 'led', 'إشارة ضوئية'] },
    { id: 'strip', label: 'شريط LED', kind: 'output', words: ['شريط', 'نيون', 'rgb', 'ws2812', 'strip'] },
    { id: 'servo', label: 'سيرفو', kind: 'output', words: ['سيرفو', 'servo', 'ذراع', 'باب', 'بوابة', 'بوابه', 'door', 'gate'] },
    { id: 'motor', label: 'موتور DC', kind: 'output', words: ['موتور', 'محرك', 'عجلة', 'عجله', 'motor', 'wheel'] },
    { id: 'stepper', label: 'محرك خطوي', kind: 'output', words: ['ستيبر', 'خطوي', 'stepper'] },
    { id: 'relay', label: 'ريليه', kind: 'output', words: ['ريليه', 'relay'] },

    // شاشات
    { id: 'lcd', label: 'شاشة LCD', kind: 'display', words: ['شاشة', 'شاشه', 'lcd', 'display', 'عرض'] },
    { id: 'oled', label: 'شاشة OLED', kind: 'display', words: ['oled'] },
    { id: 'seven', label: 'سيفن سيجمنت', kind: 'display', words: ['سيفن', 'سيجمنت', 'seven', 'tm1637'] },

    // اتصال
    { id: 'wifi', label: 'واي فاي', kind: 'comms', words: ['واي فاي', 'وايفاي', 'wifi', 'انترنت', 'إنترنت', 'اونلاين', 'سيرفر', 'iot', 'api', 'تطبيق'] },
    { id: 'bluetooth', label: 'بلوتوث', kind: 'comms', words: ['بلوتوث', 'bluetooth'] },
    { id: 'nrf', label: 'لاسلكي NRF', kind: 'comms', words: ['nrf', 'لاسلكي', 'راديو'] },

    // تغذية
    { id: 'battery', label: 'بطارية', kind: 'power', words: ['بطارية', 'بطاريه', 'بطاريات', 'battery', 'محمول'] },
    { id: 'buck', label: 'منظم جهد باك', kind: 'power', words: ['باك', 'منظم جهد', 'buck', 'lm2596'] },
];

function normalize(text: string): string {
    return text
        .toLowerCase()
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function stripAr(word: string): string {
    let w = word;
    if (w.length > 4 && /^[وفبلك]/.test(w)) w = w.slice(1);
    if (w.length >= 4 && w.startsWith('ال')) w = w.slice(2);
    return w;
}

function hitWord(word: string, kw: string): boolean {
    if (word === kw) return true;
    if (kw.length >= 3 && word.includes(kw)) return true;
    const ws = stripAr(word);
    const ks = stripAr(kw);
    if (ws === ks) return true;
    if (ks.length >= 4 && ws.includes(ks)) return true;
    return false;
}

export function extractFeatures(idea: string): Feature[] {
    const cleaned = idea.replace(/رطوبة\s+التربة|رطوبه\s+التربه/g, 'تربة');
    const norm = normalize(cleaned);
    const words = norm.split(' ').filter(Boolean);
    const found: Feature[] = [];

    for (const rule of RULES) {
        const matched: string[] = [];
        for (const raw of rule.words) {
            const kw = normalize(raw);
            if (!kw) continue;
            const hit = kw.includes(' ') ? norm.includes(kw) : words.some((w) => hitWord(w, kw));
            if (hit) matched.push(raw);
        }
        if (matched.length) found.push({ id: rule.id, label: rule.label, kind: rule.kind, matched });
    }

    return found;
}
