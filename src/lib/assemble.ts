import { pinLabel } from './boards';
import type { Board } from './boards';
import { getPart } from './parts';
import type { Feature } from './features';

export type SignalKind = 'analog_in' | 'digital_in' | 'digital_out' | 'pwm_out' | 'i2c' | 'spi' | 'serial';
export type Signal = { key: string; kind: SignalKind; label: string; partKey: string; partPin: string; note?: string };
export type PartLine = { key: string; qty: number; role: string };
export type Reading = { key: string; label: string; unit: string; min: number; max: number; start: number; decimals: number; varName: string; partKey: string };
export type Rule = { key: string; label: string; partKey: string; sensorKey: string; op: '>' | '<'; threshold: number; on: string; off: string };
export type PinRow = { boardPin: string; partKey: string; partName: string; partPin: string; kind: string; note?: string };

export type Assembly = {
    parts: PartLine[];
    signals: Signal[];
    readings: Reading[];
    rules: Rule[];
    libraries: string[];
    warnings: string[];
    notes: string[];
    pinMap: Record<string, string>;
    signalRows: PinRow[];
    powerRows: PinRow[];
    summary: string;
};

const KIND_LABEL: Record<string, string> = {
    analog_in: 'دخل تماثلي',
    digital_in: 'دخل رقمي',
    digital_out: 'خرج رقمي',
    pwm_out: 'خرج PWM',
    i2c: 'ناقل I2C',
    spi: 'ناقل SPI',
    serial: 'سيريال',
};

const LIB_BY_PART: Record<string, string[]> = {
    dht22: ['DHT.h'],
    dht11: ['DHT.h'],
    lcd: ['Wire.h', 'LiquidCrystal_I2C.h'],
    oled: ['Wire.h', 'Adafruit_GFX.h', 'Adafruit_SSD1306.h'],
    seven: ['TM1637Display.h'],
    rfid: ['SPI.h', 'MFRC522.h'],
    keypad: ['Keypad.h'],
    loadcell: ['HX711.h'],
    servo: ['Servo.h'],
    stepper: ['Stepper.h'],
    strip: ['Adafruit_NeoPixel.h'],
    nrf24: ['SPI.h', 'RF24.h'],
    hc05: ['SoftwareSerial.h'],
    esp8266: ['SoftwareSerial.h'],
};

const PRIORITY: Record<string, string[]> = {
    pump: ['soil', 'water', 'button'],
    valve: ['soil', 'water', 'button'],
    fan: ['temp', 'gas', 'button'],
    lamp: ['motion', 'light', 'flame', 'button'],
    buzzer: ['gas', 'flame', 'temp', 'water', 'distance', 'weight', 'current', 'motion', 'soil', 'button'],
    led: ['motion', 'light', 'soil', 'temp', 'water', 'gas', 'button'],
    strip: ['motion', 'light', 'button'],
    servo: ['distance', 'access', 'button'],
    motor: ['distance', 'button', 'motion'],
    stepper: ['button', 'distance'],
    relay: ['motion', 'soil', 'temp', 'gas', 'button'],
};

const THRESH: Record<string, { op: '>' | '<'; value: number }> = {
    'pump:soil': { op: '<', value: 35 },
    'pump:water': { op: '<', value: 20 },
    'fan:temp': { op: '>', value: 30 },
    'fan:gas': { op: '>', value: 300 },
    'lamp:motion': { op: '>', value: 20 },
    'lamp:light': { op: '<', value: 300 },
    'lamp:flame': { op: '>', value: 50 },
    'buzzer:gas': { op: '>', value: 300 },
    'buzzer:flame': { op: '>', value: 50 },
    'buzzer:temp': { op: '>', value: 35 },
    'buzzer:water': { op: '<', value: 20 },
    'buzzer:distance': { op: '<', value: 30 },
    'buzzer:weight': { op: '>', value: 4000 },
    'buzzer:current': { op: '>', value: 5 },
    'buzzer:motion': { op: '>', value: 20 },
    'buzzer:soil': { op: '<', value: 25 },
    'led:motion': { op: '>', value: 20 },
    'led:light': { op: '<', value: 300 },
    'led:soil': { op: '<', value: 35 },
    'led:temp': { op: '>', value: 35 },
    'led:water': { op: '<', value: 20 },
    'led:gas': { op: '>', value: 300 },
    'strip:motion': { op: '>', value: 20 },
    'strip:light': { op: '<', value: 300 },
    'servo:distance': { op: '<', value: 40 },
    'servo:access': { op: '>', value: 50 },
    'servo:button': { op: '>', value: 50 },
    'motor:distance': { op: '<', value: 40 },
    'motor:button': { op: '>', value: 50 },
    'motor:motion': { op: '>', value: 20 },
    'stepper:button': { op: '>', value: 50 },
    'stepper:distance': { op: '<', value: 40 },
    'relay:motion': { op: '>', value: 20 },
    'relay:soil': { op: '<', value: 35 },
    'relay:temp': { op: '>', value: 30 },
    'relay:gas': { op: '>', value: 300 },
    'relay:button': { op: '>', value: 50 },
};

const ON_OFF: Record<string, { on: string; off: string }> = {
    pump: { on: 'شغالة', off: 'واقفة' },
    valve: { on: 'مفتوح', off: 'مقفول' },
    fan: { on: 'شغالة', off: 'واقفة' },
    lamp: { on: 'منوّرة', off: 'مطفية' },
    buzzer: { on: 'بيصرخ', off: 'ساكت' },
    led: { on: 'منوّر', off: 'مطفي' },
    strip: { on: 'منوّر', off: 'مطفي' },
    servo: { on: 'مفتوح', off: 'مقفول' },
    motor: { on: 'شغال', off: 'واقف' },
    stepper: { on: 'بيلف', off: 'واقف' },
    relay: { on: 'شغال', off: 'واقف' },
};

const SENSOR_READINGS: Record<string, Omit<Reading, 'varName' | 'partKey'>> = {
    soil: { key: 'soil', label: 'رطوبة التربة', unit: '%', min: 0, max: 100, start: 55, decimals: 0 },
    temp: { key: 'temp', label: 'الحرارة', unit: '°م', min: 18, max: 46, start: 26, decimals: 1 },
    gas: { key: 'gas', label: 'قراءة الغاز', unit: 'قراءة خام', min: 80, max: 700, start: 120, decimals: 0 },
    motion: { key: 'motion', label: 'إشارة الحركة', unit: '%', min: 0, max: 100, start: 5, decimals: 0 },
    distance: { key: 'distance', label: 'المسافة', unit: 'سنتي', min: 10, max: 200, start: 120, decimals: 0 },
    light: { key: 'light', label: 'مستوى الضوء', unit: 'قراءة خام', min: 0, max: 1023, start: 600, decimals: 0 },
    flame: { key: 'flame', label: 'إشارة اللهب', unit: '%', min: 0, max: 100, start: 5, decimals: 0 },
    water: { key: 'water', label: 'منسوب المية', unit: '%', min: 0, max: 100, start: 65, decimals: 0 },
    access: { key: 'access', label: 'قراءة الكارت', unit: '%', min: 0, max: 100, start: 0, decimals: 0 },
    weight: { key: 'weight', label: 'الوزن', unit: 'جرام', min: 0, max: 5000, start: 200, decimals: 0 },
    current: { key: 'current', label: 'التيار', unit: 'أمبير', min: 0, max: 10, start: 0.4, decimals: 2 },
    count: { key: 'count', label: 'عدد الأشخاص', unit: 'شخص', min: 0, max: 30, start: 0, decimals: 0 },
    button: { key: 'button', label: 'الزرار', unit: '%', min: 0, max: 100, start: 0, decimals: 0 },
};

type Builder = {
    parts: PartLine[];
    signals: Signal[];
    readings: Reading[];
    libraries: Set<string>;
    warnings: string[];
    notes: string[];
};

function addPart(b: Builder, key: string, qty: number, role: string) {
    const existing = b.parts.find((line) => line.key === key);
    if (existing) {
        existing.qty += qty;
        return;
    }
    b.parts.push({ key, qty, role });
}

function addLibs(b: Builder, key: string) {
    const libs = LIB_BY_PART[key];
    if (libs) libs.forEach((lib) => b.libraries.add(lib));
}

function addReading(b: Builder, key: string, partKey: string) {
    if (b.readings.some((r) => r.key === key)) return;
    const base = SENSOR_READINGS[key];
    if (!base) return;
    b.readings.push({ ...base, partKey, varName: key + 'Value' });
}


export function makeReading(key: string, partKey: string, varName?: string): Reading | null {
    const base = SENSOR_READINGS[key];
    if (!base) return null;
    return { ...base, partKey, varName: varName || key + 'Value' };
}

export const READING_KEYS = Object.keys(SENSOR_READINGS);

export function assemble(features: Feature[], board: Board): Assembly {
    const b: Builder = { parts: [], signals: [], readings: [], libraries: new Set<string>(), warnings: [], notes: [] };
    const ids = new Set(features.map((f) => f.id));

    if (ids.has('soil')) {
        addPart(b, 'soil', 1, 'بيقرا نسبة الرطوبة في التربة');
        b.signals.push({ key: 'soil', kind: 'analog_in', label: 'حساس رطوبة التربة', partKey: 'soil', partPin: 'AOUT', note: 'خرج تماثلي' });
        addReading(b, 'soil', 'soil');
    }
    if (ids.has('dht')) {
        addPart(b, 'dht22', 1, 'بيقيس الحرارة والرطوبة');
        addPart(b, 'res10k', 1, 'مقاومة سحب لخط بيانات الحساس');
        b.signals.push({ key: 'dht', kind: 'digital_in', label: 'DHT22', partKey: 'dht22', partPin: 'DATA', note: 'ومقاومة ١٠ كيلو بين DATA وVCC' });
        addReading(b, 'temp', 'dht22');
        addLibs(b, 'dht22');
    }
    if (ids.has('gas')) {
        addPart(b, 'mq2', 1, 'بيقيس تركيز الغاز والدخان');
        b.signals.push({ key: 'gas', kind: 'analog_in', label: 'حساس الغاز MQ-2', partKey: 'mq2', partPin: 'AOUT' });
        addReading(b, 'gas', 'mq2');
        b.notes.push('MQ-2 محتاج تسخين ٢٤ ساعة أول مرة، ودقيقة كل تشغيل.');
    }
    if (ids.has('motion')) {
        addPart(b, 'pir', 1, 'بيكتشف الحركة');
        b.signals.push({ key: 'motion', kind: 'digital_in', label: 'حساس الحركة PIR', partKey: 'pir', partPin: 'OUT' });
        addReading(b, 'motion', 'pir');
        b.notes.push('PIR محتاج ٣٠ إلى ٦٠ ثانية تسخين أول ما تشغّله.');
    }
    if (ids.has('distance')) {
        addPart(b, 'ultrasonic', 1, 'بيقيس المسافة بالموجات فوق الصوتية');
        b.signals.push({ key: 'trig', kind: 'digital_out', label: 'HC-SR04 (TRIG)', partKey: 'ultrasonic', partPin: 'Trig' });
        b.signals.push({ key: 'echo', kind: 'digital_in', label: 'HC-SR04 (ECHO)', partKey: 'ultrasonic', partPin: 'Echo' });
        addReading(b, 'distance', 'ultrasonic');
    }
    if (ids.has('light')) {
        addPart(b, 'ldr', 1, 'بيقيس مستوى الضوء');
        addPart(b, 'res10k', 1, 'مقاومة مقسم الجهد');
        b.signals.push({ key: 'light', kind: 'analog_in', label: 'مقاومة ضوئية LDR', partKey: 'ldr', partPin: 'نقطة المنتصف' });
        addReading(b, 'light', 'ldr');
    }
    if (ids.has('flame')) {
        addPart(b, 'flame', 1, 'بيحس باللهب');
        b.signals.push({ key: 'flame', kind: 'digital_in', label: 'حساس اللهب', partKey: 'flame', partPin: 'DO' });
        addReading(b, 'flame', 'flame');
    }
    if (ids.has('water')) {
        addPart(b, 'water_level', 1, 'بيقيس منسوب المية');
        b.signals.push({ key: 'water', kind: 'analog_in', label: 'حساس مستوى الماء', partKey: 'water_level', partPin: 'AOUT' });
        addReading(b, 'water', 'water_level');
    }
    if (ids.has('rfid')) {
        addPart(b, 'rfid', 1, 'بيقرا كروت الدخول');
        b.signals.push({ key: 'rfid', kind: 'spi', label: 'قارئ RFID RC522', partKey: 'rfid', partPin: 'SPI' });
        b.signals.push({ key: 'rfid_rst', kind: 'digital_out', label: 'RC522 (RST)', partKey: 'rfid', partPin: 'RST' });
        addReading(b, 'access', 'rfid');
        addLibs(b, 'rfid');
        b.notes.push('الكارت لازم يتسجّل في الكود الأول قبل ما الباب يفتح.');
    }
    if (ids.has('keypad')) {
        addPart(b, 'keypad', 1, 'لوحة أرقام لإدخال الكود');
        b.signals.push({ key: 'keypad', kind: 'digital_in', label: 'كيباد 4×4', partKey: 'keypad', partPin: 'R1–R4 / C1–C4' });
        addReading(b, 'access', 'keypad');
        addLibs(b, 'keypad');
        b.warnings.push('الكيباد بياخد ٨ بِنات، فباقي المكونات هتزحم على البورد الصغير.');
    }
    if (ids.has('weight')) {
        addPart(b, 'loadcell', 1, 'بيقيس الوزن');
        b.signals.push({ key: 'hx_dt', kind: 'digital_in', label: 'HX711 (DT)', partKey: 'loadcell', partPin: 'DT' });
        b.signals.push({ key: 'hx_sck', kind: 'digital_in', label: 'HX711 (SCK)', partKey: 'loadcell', partPin: 'SCK' });
        addReading(b, 'weight', 'loadcell');
        addLibs(b, 'loadcell');
    }
    if (ids.has('current')) {
        addPart(b, 'acs712', 1, 'بيقيس التيار');
        b.signals.push({ key: 'current', kind: 'analog_in', label: 'حساس التيار ACS712', partKey: 'acs712', partPin: 'OUT' });
        addReading(b, 'current', 'acs712');
    }
    if (ids.has('counter')) {
        addPart(b, 'ir', 2, 'حساسين للدخول والخروج');
        b.signals.push({ key: 'ir1', kind: 'digital_in', label: 'حساس الدخول', partKey: 'ir', partPin: 'OUT' });
        b.signals.push({ key: 'ir2', kind: 'digital_in', label: 'حساس الخروج', partKey: 'ir', partPin: 'OUT' });
        addReading(b, 'count', 'ir');
        b.notes.push('ترتيب العبور بين الحساسين هو اللي بيفرّق بين الداخل والخارج.');
    }
    if (ids.has('button')) {
        addPart(b, 'button', 1, 'تحكم يدوي');
        b.signals.push({ key: 'button', kind: 'digital_in', label: 'زرار الضغط', partKey: 'button', partPin: 'طرف ١' });
        addReading(b, 'button', 'button');
    }

    const wantsLcd = ids.has('lcd');
    const wantsOled = ids.has('oled');
    const wantsSeven = ids.has('seven');
    if (wantsLcd || wantsOled || wantsSeven) {
        if (wantsLcd || wantsOled) {
            const key = wantsOled && !wantsLcd ? 'oled' : 'lcd';
            addPart(b, key, 1, 'بتعرض القراءات');
            b.signals.push({ key: 'display', kind: 'i2c', label: key === 'oled' ? 'شاشة OLED' : 'شاشة LCD', partKey: key, partPin: 'SDA/SCL' });
            addLibs(b, key);
        }
        if (wantsSeven) {
            addPart(b, 'seven', 1, 'بتعرض رقم كبير');
            b.signals.push({ key: 'seven_clk', kind: 'digital_out', label: 'TM1637 (CLK)', partKey: 'seven', partPin: 'CLK' });
            b.signals.push({ key: 'seven_dio', kind: 'digital_out', label: 'TM1637 (DIO)', partKey: 'seven', partPin: 'DIO' });
            addLibs(b, 'seven');
        }
    }

    const outputs: string[] = [];
    const addOutput = (id: string) => {
        if (!outputs.includes(id)) outputs.push(id);
    };

    if (ids.has('pump')) {
        addOutput('pump');
        addPart(b, 'relay1', 1, 'بيفصل تيار المضخة عن البورد');
        addPart(b, 'pump5', 1, 'بيسحب المية من الخزان');
        b.signals.push({ key: 'pump', kind: 'digital_out', label: 'ريليه المضخة', partKey: 'relay1', partPin: 'IN' });
    }
    if (ids.has('valve')) {
        addOutput('valve');
        addPart(b, 'relay1', 1, 'بيفصل تيار المحبس عن البورد');
        addPart(b, 'valve12', 1, 'محبس يفتح ويقفل المية');
        b.signals.push({ key: 'valve', kind: 'digital_out', label: 'ريليه المحبس', partKey: 'relay1', partPin: 'IN' });
    }
    if (ids.has('fan')) {
        addOutput('fan');
        addPart(b, 'relay1', 1, 'بيشغّل المروحة');
        addPart(b, 'fan5', 1, 'المروحة');
        b.signals.push({ key: 'fan', kind: 'digital_out', label: 'ريليه المروحة', partKey: 'relay1', partPin: 'IN' });
    }
    if (ids.has('lamp')) {
        addOutput('lamp');
        addPart(b, 'relay1', 1, 'بيشغّل اللمبة');
        addPart(b, 'lamp', 1, 'اللمبة نفسها');
        b.signals.push({ key: 'lamp', kind: 'digital_out', label: 'ريليه اللمبة', partKey: 'relay1', partPin: 'IN' });
        b.notes.push('الريليه بيتحكم في اللمبة، وتوصيل ٢٢٠ فولت يحتاج كهربجي.');
    }
    if (ids.has('buzzer')) {
        addOutput('buzzer');
        addPart(b, 'buzzer', 1, 'إنذار صوتي');
        b.signals.push({ key: 'buzzer', kind: 'digital_out', label: 'البازر', partKey: 'buzzer', partPin: '+' });
    }
    if (ids.has('led')) {
        addOutput('led');
        addPart(b, 'led', 1, 'إشارة ضوئية');
        b.signals.push({ key: 'led', kind: 'digital_out', label: 'LED الإشارة', partKey: 'led', partPin: 'الأنود +' });
    }
    if (ids.has('strip')) {
        addOutput('strip');
        addPart(b, 'strip', 1, 'إضاءة ملونة');
        b.signals.push({ key: 'strip', kind: 'digital_out', label: 'شريط WS2812', partKey: 'strip', partPin: 'DIN' });
        addLibs(b, 'strip');
        b.warnings.push('شريط WS2812 بيسحب تيار عالي، لازم تغذية ٥ فولت ٢ أمبير منفصلة ومكثف ١٠٠٠ ميكرو.');
    }
    if (ids.has('servo')) {
        addOutput('servo');
        addPart(b, 'servo', 1, 'بيحرّك الذراع أو الباب');
        b.signals.push({ key: 'servo', kind: 'pwm_out', label: 'سيرفو', partKey: 'servo', partPin: 'Signal' });
    }
    if (ids.has('motor')) {
        addOutput('motor');
        addPart(b, 'l298n', 1, 'درايفر الموتور');
        addPart(b, 'motor_dc', 1, 'الموتور');
        b.signals.push({ key: 'in1', kind: 'digital_out', label: 'L298N (IN1)', partKey: 'l298n', partPin: 'IN1' });
        b.signals.push({ key: 'in2', kind: 'digital_out', label: 'L298N (IN2)', partKey: 'l298n', partPin: 'IN2' });
        b.signals.push({ key: 'en', kind: 'pwm_out', label: 'L298N (EN)', partKey: 'l298n', partPin: 'ENA' });
    }
    if (ids.has('stepper')) {
        addOutput('stepper');
        addPart(b, 'stepper', 1, 'محرك خطوي بدقة عالية');
        b.signals.push({ key: 'st1', kind: 'digital_out', label: 'ULN2003 (IN1)', partKey: 'stepper', partPin: 'IN1' });
        b.signals.push({ key: 'st2', kind: 'digital_out', label: 'ULN2003 (IN2)', partKey: 'stepper', partPin: 'IN2' });
        b.signals.push({ key: 'st3', kind: 'digital_out', label: 'ULN2003 (IN3)', partKey: 'stepper', partPin: 'IN3' });
        b.signals.push({ key: 'st4', kind: 'digital_out', label: 'ULN2003 (IN4)', partKey: 'stepper', partPin: 'IN4' });
        addLibs(b, 'stepper');
    }
    if (ids.has('relay')) {
        addOutput('relay');
        addPart(b, 'relay1', 1, 'مخرج ريليه مستقل');
        b.signals.push({ key: 'relay', kind: 'digital_out', label: 'ريليه', partKey: 'relay1', partPin: 'IN' });
    }

    if (ids.has('wifi')) {
        if (board.id === 'esp32') {
            b.libraries.add('WiFi.h');
            b.notes.push('الواي فاي مدمج في ESP32، مفيش موديول إضافي.');
        } else {
            addPart(b, 'esp8266', 1, 'بيضيف واي فاي للبورد');
            b.signals.push({ key: 'esp_tx', kind: 'digital_out', label: 'ESP-01 (RXD)', partKey: 'esp8266', partPin: 'RXD' });
            b.signals.push({ key: 'esp_rx', kind: 'digital_in', label: 'ESP-01 (TXD)', partKey: 'esp8266', partPin: 'TXD' });
            addLibs(b, 'esp8266');
            b.notes.push('ESP-01 محتاج ٣.٣ فولت وتيار عالي، وبيتوصّل على SoftwareSerial.');
        }
    }
    if (ids.has('bluetooth')) {
        addPart(b, 'hc05', 1, 'بلوتوث للتحكم عن بعد');
        b.signals.push({ key: 'bt_tx', kind: 'digital_out', label: 'HC-05 (RXD)', partKey: 'hc05', partPin: 'RXD', note: 'محتاج مقسم جهد من ٥ لـ٣.٣ فولت' });
        b.signals.push({ key: 'bt_rx', kind: 'digital_in', label: 'HC-05 (TXD)', partKey: 'hc05', partPin: 'TXD' });
        addLibs(b, 'hc05');
    }
    if (ids.has('nrf')) {
        addPart(b, 'nrf24', 1, 'اتصال لاسلكي');
        b.signals.push({ key: 'nrf', kind: 'spi', label: 'NRF24L01', partKey: 'nrf24', partPin: 'SPI' });
        b.signals.push({ key: 'nrf_ce', kind: 'digital_out', label: 'NRF24 (CE)', partKey: 'nrf24', partPin: 'CE' });
        addLibs(b, 'nrf24');
    }

    if (ids.has('battery')) {
        addPart(b, 'batt18650', 1, 'تغذية محمولة');
        addPart(b, 'tp4056', 1, 'شحن البطارية');
        if (board.id !== 'esp32') addPart(b, 'buck', 1, 'تنزيل جهد البطارية لـ٥ فولت');
        b.notes.push('البطارية محتاجة منظم جهد، والجهد بينزل تحت ٥ فولت قبل ما تخلص.');
    }
    if (ids.has('buck')) addPart(b, 'buck', 1, 'منظم جهد');

    if (!b.readings.length) {
        b.warnings.push('مفيش حساس في الفكرة، فالبورد مش هيبقى عنده إشارة يتحرك عليها. ضفنا زرار تحكم يدوي.');
        addPart(b, 'button', 1, 'تحكم يدوي');
        b.signals.push({ key: 'button', kind: 'digital_in', label: 'زرار الضغط', partKey: 'button', partPin: 'طرف ١' });
        addReading(b, 'button', 'button');
    }
    if (!outputs.length && !wantsLcd && !wantsOled && !wantsSeven) {
        addPart(b, 'lcd', 1, 'بتعرض القراءات');
        b.signals.push({ key: 'display', kind: 'i2c', label: 'شاشة LCD', partKey: 'lcd', partPin: 'SDA/SCL' });
        addLibs(b, 'lcd');
        b.notes.push('الفكرة فيها حساس من غير مخرج، فحطينا شاشة تعرض القراءة.');
    }

    const needs12 = b.parts.some((line) => getPart(line.key).v.includes('12'));
    const needs5 = b.parts.some((line) => getPart(line.key).ext && getPart(line.key).v.includes('5'));
    if (needs12) addPart(b, 'power12', 1, 'تغذية ١٢ فولت للموتور أو المحبس');
    else if (needs5) addPart(b, 'power5', 1, 'تغذية ٥ فولت للمكونات اللي بتسحب عالي');

    addPart(b, 'breadboard', 1, 'تركيب المكونات من غير لحام');
    addPart(b, 'jumpers', 1, 'التوصيلات');

    const used = new Set<string>();
    const pinMap: Record<string, string> = {};
    const hasI2c = b.signals.some((s) => s.kind === 'i2c');
    const hasSpi = b.signals.some((s) => s.kind === 'spi');
    if (hasI2c) {
        used.add(board.i2c[0]);
        used.add(board.i2c[1]);
    }
    if (hasSpi) board.spi.forEach((pin) => used.add(pin));
    if (ids.has('rfid')) pinMap.rfid_ss = board.spi[0];
    if (ids.has('nrf')) pinMap.nrf_csn = board.spi[0];

    const take = (pool: string[]): string | undefined => pool.find((pin) => !used.has(pin));
    const order: SignalKind[] = ['analog_in', 'pwm_out', 'digital_out', 'digital_in'];
    for (const kind of order) {
        const pool = kind === 'analog_in' ? board.analogIn : kind === 'pwm_out' ? board.pwm : board.digital;
        for (const signal of b.signals.filter((s) => s.kind === kind)) {
            if (signal.key === 'keypad') {
                const slots = pool.filter((pin) => !used.has(pin)).slice(0, 8);
                if (slots.length < 8) b.warnings.push('الكيباد محتاج ٨ بِنات ومفيش غير ' + slots.length + ' متاحين.');
                slots.forEach((pin) => used.add(pin));
                pinMap.keypad = slots.join(',');
                continue;
            }
            const pin = take(pool);
            if (!pin) {
                b.warnings.push('البِنات خلصت عند ' + signal.label + '. استخدم ESP32 أو شيل مكوّن.');
                continue;
            }
            pinMap[signal.key] = pin;
            used.add(pin);
        }
    }

    const rules: Rule[] = [];
    const readingKeys = b.readings.map((r) => r.key);
    for (const out of outputs) {
        const priority = PRIORITY[out] || [];
        const sensorKey = priority.find((key) => readingKeys.includes(key));
        if (!sensorKey) {
            b.warnings.push('المخرج ' + partLabel(out) + ' مالوش حساس مرتبط، فهيشتغل على الزرار.');
            continue;
        }
        const base = SENSOR_READINGS[sensorKey];
        const thresh = THRESH[out + ':' + sensorKey] || { op: '>' as const, value: Math.round((base.min + base.max) / 2) };
        const labels = ON_OFF[out] || { on: 'شغال', off: 'واقف' };
        const relayBacked = ['pump', 'valve', 'fan', 'lamp', 'relay'].includes(out);
        rules.push({ key: out, label: partLabel(out), partKey: relayBacked ? 'relay1' : out, sensorKey, op: thresh.op, threshold: thresh.value, on: labels.on, off: labels.off });
    }

    const signalRows: PinRow[] = [];
    for (const signal of b.signals) {
        const part = getPart(signal.partKey);
        if (signal.kind === 'i2c') {
            signalRows.push({ boardPin: pinLabel(board, board.i2c[0]), partKey: part.key, partName: part.ar, partPin: 'SDA', kind: 'ناقل I2C' });
            signalRows.push({ boardPin: pinLabel(board, board.i2c[1]), partKey: part.key, partName: part.ar, partPin: 'SCL', kind: 'ناقل I2C' });
            continue;
        }
        if (signal.kind === 'spi') {
            const names = ['SS', 'SCK', 'MOSI', 'MISO'];
            board.spi.forEach((pin, index) => {
                signalRows.push({ boardPin: pinLabel(board, pin), partKey: part.key, partName: part.ar, partPin: names[index] || 'SPI', kind: 'ناقل SPI' });
            });
            continue;
        }
        if (signal.key === 'keypad') {
            signalRows.push({ boardPin: '٨ بِنات رقمية', partKey: part.key, partName: part.ar, partPin: signal.partPin, kind: 'دخل رقمي', note: 'الصفوف والأعمدة' });
            continue;
        }
        const pin = pinMap[signal.key];
        if (!pin) continue;
        signalRows.push({ boardPin: pinLabel(board, pin), partKey: part.key, partName: part.ar, partPin: signal.partPin, kind: KIND_LABEL[signal.kind], note: signal.note });
    }

    const powerRows: PinRow[] = [];
    const pinPowered = ['led', 'led_red', 'led_green', 'buzzer'];
    for (const line of b.parts) {
        const part = getPart(line.key);
        if (part.cat === 'passive' || part.cat === 'power') continue;
        if (pinPowered.includes(part.key)) continue;
        const rail = part.ext ? '5V خارجي' : board.id === 'esp32' && /5/.test(part.v) ? 'VIN (٥ فولت)' : '5V';
        const note = part.ext ? 'من مصدر منفصل، والأرضي مشترك مع البورد' : board.id === 'esp32' && /5/.test(part.v) ? 'الـESP32 بياخد ٥ فولت على VIN من USB' : undefined;
        powerRows.push({ boardPin: rail, partKey: part.key, partName: part.ar, partPin: 'VCC', kind: 'تغذية', note });
        powerRows.push({ boardPin: 'GND', partKey: part.key, partName: part.ar, partPin: 'GND', kind: 'أرضي' });
    }

    if (board.id === 'esp32' && b.parts.some((line) => /5/.test(getPart(line.key).v) && getPart(line.key).cat === 'sensor')) {
        b.warnings.push('حساسات ٥ فولت على ESP32: لازم مقسم جهد (١ كيلو و٢ كيلو) قبل البِن الرقمي، وإلا البِن بيتحرق.');
    }

    const readingLabels = b.readings.map((r) => r.label).join(' و');
    const outLabels = rules.map((r) => r.label);
    const displayLabel = wantsOled ? 'شاشة OLED' : wantsLcd ? 'شاشة LCD' : wantsSeven ? 'سيفن سيجمنت' : '';
    const summary = 'بيقرا ' + (readingLabels || 'الزرار') + (outLabels.length ? '، ويشغّل ' + outLabels.join(' و') : '') + (displayLabel ? '، ويعرض القراءات على ' + displayLabel : '') + '.';

    return {
        parts: b.parts,
        signals: b.signals,
        readings: b.readings,
        rules,
        libraries: Array.from(b.libraries),
        warnings: b.warnings,
        notes: b.notes,
        pinMap,
        signalRows,
        powerRows,
        summary,
    };
}

function partLabel(id: string): string {
    const map: Record<string, string> = {
        pump: 'المضخة',
        valve: 'المحبس',
        fan: 'المروحة',
        lamp: 'الإنارة',
        buzzer: 'البازر',
        led: 'ليد الإشارة',
        strip: 'شريط الليد',
        servo: 'السيرفو',
        motor: 'الموتور',
        stepper: 'المحرك الخطوي',
        relay: 'الريليه',
    };
    return map[id] || id;
}
