export type PartCat = 'sensor' | 'actuator' | 'module' | 'display' | 'comms' | 'passive' | 'power';

export type Part = {
    key: string;
    ar: string;
    en: string;
    v: string;
    iMa: number;
    iIdle: number;
    price: number;
    cat: PartCat;
    note?: string;
    ext?: boolean;
};

/**
 * مكتبة مكونات مكتوبة بإيد. الأرقام من داتاشيت المكونات الشائعة:
 * iMa = التيار وقت التشغيل، iIdle = وقت السكون.
 * الأسعار تقديرية للسوق المصري (ديسمبر ٢٠٢٦) بالجنيه، ومتغيرة.
 */
export const PARTS: Record<string, Part> = {
    dht22: { key: 'dht22', ar: 'حساس حرارة ورطوبة DHT22', en: 'DHT22', v: '3.3–5 فولت', iMa: 1.5, iIdle: 0.05, price: 180, cat: 'sensor', note: 'دقة ±٠.٥ درجة، بيقرا كل ثانيتين' },
    dht11: { key: 'dht11', ar: 'حساس حرارة ورطوبة DHT11', en: 'DHT11', v: '3.3–5 فولت', iMa: 1, iIdle: 0.05, price: 90, cat: 'sensor', note: 'أرخص وأقل دقة من DHT22' },
    ds18b20: { key: 'ds18b20', ar: 'حساس حرارة DS18B20 مقاوم للماء', en: 'DS18B20', v: '3–5.5 فولت', iMa: 1.5, iIdle: 0.5, price: 100, cat: 'sensor', note: 'مناسب للسوائل، دقة ±٠.٥ درجة' },
    soil: { key: 'soil', ar: 'حساس رطوبة تربة سعوي', en: 'Soil sensor', v: '3.3–5 فولت', iMa: 5, iIdle: 5, price: 220, cat: 'sensor', note: 'سعوي مش مقاومي، فمابيسدّاش مع الوقت' },
    ldr: { key: 'ldr', ar: 'مقاومة ضوئية LDR', en: 'LDR', v: '5 فولت', iMa: 0.2, iIdle: 0.2, price: 25, cat: 'sensor', note: 'محتاجة مقاومة ١٠ كيلو لتكوين مقسم جهد' },
    pir: { key: 'pir', ar: 'حساس حركة PIR HC-SR501', en: 'HC-SR501', v: '5 فولت', iMa: 1.2, iIdle: 0.06, price: 130, cat: 'sensor', note: 'مدى ٧ متر وزاوية ١١٠ درجة' },
    ir: { key: 'ir', ar: 'حساس عوائق تحت الحمرا FC-51', en: 'FC-51', v: '5 فولت', iMa: 20, iIdle: 20, price: 45, cat: 'sensor', note: 'مدى ٢ إلى ٣٠ سنتي' },
    ultrasonic: { key: 'ultrasonic', ar: 'حساس مسافة HC-SR04', en: 'HC-SR04', v: '5 فولت', iMa: 15, iIdle: 2, price: 110, cat: 'sensor', note: 'مدى ٢ سنتي إلى ٤ متر' },
    mq2: { key: 'mq2', ar: 'حساس غاز ودخان MQ-2', en: 'MQ-2', v: '5 فولت', iMa: 150, iIdle: 150, price: 160, cat: 'sensor', note: 'سخّان داخلي بيسحب تيار عالي على طول' },
    flame: { key: 'flame', ar: 'حساس لهب', en: 'Flame sensor', v: '5 فولت', iMa: 15, iIdle: 15, price: 60, cat: 'sensor', note: 'بيحس باللهب في مدى متر تقريبًا' },
    water_level: { key: 'water_level', ar: 'حساس مستوى ماء', en: 'Water level', v: '5 فولت', iMa: 5, iIdle: 5, price: 70, cat: 'sensor', note: 'مقاومي، بيتأكسد بعد فترة' },
    button: { key: 'button', ar: 'زرار ضغط', en: 'Push button', v: '5 فولت', iMa: 0.02, iIdle: 0.02, price: 10, cat: 'sensor', note: 'بيستخدم مع INPUT_PULLUP' },
    rfid: { key: 'rfid', ar: 'قارئ كروت RFID RC522', en: 'RC522', v: '3.3 فولت', iMa: 26, iIdle: 26, price: 200, cat: 'sensor', note: 'بيشتغل على ناقل SPI' },
    keypad: { key: 'keypad', ar: 'كيباد 4×4', en: 'Keypad 4x4', v: '5 فولت', iMa: 0.5, iIdle: 0.5, price: 70, cat: 'sensor', note: 'بياخد ٨ بِنات' },
    loadcell: { key: 'loadcell', ar: 'خلية وزن ٥ كيلو مع HX711', en: 'Load cell + HX711', v: '5 فولت', iMa: 1.5, iIdle: 1.5, price: 250, cat: 'sensor', note: 'دقة حوالي جرام بعد المعايرة' },
    acs712: { key: 'acs712', ar: 'حساس تيار ACS712', en: 'ACS712', v: '5 فولت', iMa: 10, iIdle: 10, price: 120, cat: 'sensor', note: 'بيقيس تيار حتى ٢٠ أمبير' },
    bmp280: { key: 'bmp280', ar: 'حساس ضغط وحرارة BMP280', en: 'BMP280', v: '3.3 فولت', iMa: 0.7, iIdle: 0.2, price: 150, cat: 'sensor', note: 'بيشتغل على I2C' },

    relay1: { key: 'relay1', ar: 'وحدة ريليه ٥ فولت قناة واحدة', en: 'Relay 1ch', v: '5 فولت', iMa: 70, iIdle: 0, price: 90, cat: 'module', note: 'بتفصل الحمل الكبير عن البورد' },
    relay2: { key: 'relay2', ar: 'وحدة ريليه ٥ فولت قناتين', en: 'Relay 2ch', v: '5 فولت', iMa: 140, iIdle: 0, price: 120, cat: 'module' },
    pump5: { key: 'pump5', ar: 'مضخة ماء صغيرة ٥ فولت', en: '5V pump', v: '5 فولت', iMa: 300, iIdle: 0, price: 150, cat: 'actuator', ext: true, note: 'بتتشغّل من تغذية ٥ فولت منفصلة' },
    valve12: { key: 'valve12', ar: 'محبس ماء ١٢ فولت (سولينويد)', en: 'Solenoid valve', v: '12 فولت', iMa: 400, iIdle: 0, price: 380, cat: 'actuator', ext: true, note: 'محتاج ١٢ فولت وتيار عالي' },
    fan5: { key: 'fan5', ar: 'مروحة ٥ فولت صغيرة', en: '5V fan', v: '5 فولت', iMa: 200, iIdle: 0, price: 120, cat: 'actuator', ext: true },
    servo: { key: 'servo', ar: 'سيرفو SG90', en: 'SG90', v: '5 فولت', iMa: 250, iIdle: 10, price: 130, cat: 'actuator', ext: true, note: 'عزم ١.٨ كجم/سنتي، لباب خفيف' },
    l298n: { key: 'l298n', ar: 'درايفر موتور L298N', en: 'L298N', v: '5–12 فولت', iMa: 20, iIdle: 5, price: 120, cat: 'module', note: 'بيتحكم في اتجاه وسرعة موتور DC' },
    motor_dc: { key: 'motor_dc', ar: 'موتور DC ١٢ فولت مع عجل', en: 'DC motor', v: '12 فولت', iMa: 300, iIdle: 0, price: 200, cat: 'actuator', ext: true },
    stepper: { key: 'stepper', ar: 'محرك خطوي 28BYJ-48 مع ULN2003', en: '28BYJ-48', v: '5 فولت', iMa: 240, iIdle: 60, price: 220, cat: 'actuator', ext: true },
    buzzer: { key: 'buzzer', ar: 'بازر صوتي ٥ فولت', en: 'Buzzer', v: '5 فولت', iMa: 30, iIdle: 0, price: 15, cat: 'actuator' },
    led: { key: 'led', ar: 'LED أخضر ٥ مللي مع مقاومة ٢٢٠ أوم', en: 'LED', v: '5 فولت', iMa: 15, iIdle: 0, price: 5, cat: 'actuator' },
    led_red: { key: 'led_red', ar: 'LED أحمر ٥ مللي مع مقاومة ٢٢٠ أوم', en: 'Red LED', v: '5 فولت', iMa: 15, iIdle: 0, price: 5, cat: 'actuator' },
    led_green: { key: 'led_green', ar: 'LED أخضر ٥ مللي مع مقاومة ٢٢٠ أوم', en: 'Green LED', v: '5 فولت', iMa: 15, iIdle: 0, price: 5, cat: 'actuator' },
    strip: { key: 'strip', ar: 'شريط LED ذكي WS2812 (متر)', en: 'WS2812 strip', v: '5 فولت', iMa: 900, iIdle: 20, price: 300, cat: 'actuator', ext: true, note: 'كل ليد بيسحب ٣٠ مللي على أقصى لون' },
    lamp: { key: 'lamp', ar: 'لمبة ٢٢٠ فولت (حمل خارجي)', en: 'Mains lamp', v: '220 فولت', iMa: 0, iIdle: 0, price: 120, cat: 'actuator', note: 'بتتوصّل على نقط الريليه، والتعامل معها يحتاج كهربجي' },

    lcd: { key: 'lcd', ar: 'شاشة LCD 16×2 مع موديول I2C', en: 'LCD 16x2', v: '5 فولت', iMa: 25, iIdle: 25, price: 190, cat: 'display', note: 'بسلكين بس بفضل موديول I2C' },
    oled: { key: 'oled', ar: 'شاشة OLED 0.96 بوصة I2C', en: 'SSD1306', v: '3.3–5 فولت', iMa: 20, iIdle: 20, price: 280, cat: 'display' },
    seven: { key: 'seven', ar: 'شاشة سيفن سيجمنت ٤ أرقام TM1637', en: 'TM1637', v: '5 فولت', iMa: 20, iIdle: 20, price: 120, cat: 'display', note: 'مناسبة للأرقام زي الوزن أو العدد' },

    esp8266: { key: 'esp8266', ar: 'موديول واي فاي ESP-01', en: 'ESP8266', v: '3.3 فولت', iMa: 80, iIdle: 15, price: 180, cat: 'comms', note: 'بيضيف واي فاي للأونو، وسحبه للتيار عالي' },
    hc05: { key: 'hc05', ar: 'موديول بلوتوث HC-05', en: 'HC-05', v: '5 فولت', iMa: 40, iIdle: 40, price: 220, cat: 'comms' },
    nrf24: { key: 'nrf24', ar: 'موديول لاسلكي NRF24L01', en: 'NRF24L01', v: '3.3 فولت', iMa: 14, iIdle: 1, price: 120, cat: 'comms' },

    power5: { key: 'power5', ar: 'محول ٥ فولت ٢ أمبير', en: '5V 2A adapter', v: '5 فولت', iMa: 0, iIdle: 0, price: 180, cat: 'power' },
    power12: { key: 'power12', ar: 'محول ١٢ فولت ٢ أمبير', en: '12V 2A adapter', v: '12 فولت', iMa: 0, iIdle: 0, price: 250, cat: 'power' },
    batt18650: { key: 'batt18650', ar: 'بطاريتين ١٨٦٥٠ مع حامل', en: '2x18650', v: '7.4 فولت', iMa: 0, iIdle: 0, price: 350, cat: 'power', note: '٥٢٠٠ مللي أمبير بالساعة' },
    batt9v: { key: 'batt9v', ar: 'بطارية ٩ فولت مع كليب', en: '9V battery', v: '9 فولت', iMa: 0, iIdle: 0, price: 90, cat: 'power', note: '٥٠٠ مللي أمبير بس، بتخلص بسرعة' },
    buck: { key: 'buck', ar: 'منظم جهد LM2596 (باك)', en: 'LM2596', v: 'حتى ٣٥ فولت', iMa: 5, iIdle: 5, price: 90, cat: 'power', note: 'بينزّل الجهد ويطلّع ٥ فولت ثابتة' },
    tp4056: { key: 'tp4056', ar: 'شاحن بطارية TP4056', en: 'TP4056', v: '5 فولت', iMa: 2, iIdle: 2, price: 60, cat: 'power' },

    res10k: { key: 'res10k', ar: 'مقاومات ١٠ كيلو أوم', en: '10k resistors', v: '—', iMa: 0, iIdle: 0, price: 5, cat: 'passive' },
    breadboard: { key: 'breadboard', ar: 'بورد تجارب ٤٠٠ نقطة', en: 'Breadboard', v: '—', iMa: 0, iIdle: 0, price: 80, cat: 'passive' },
    jumpers: { key: 'jumpers', ar: 'أسلاك توصيل (٤٠ سلك)', en: 'Jumper wires', v: '—', iMa: 0, iIdle: 0, price: 60, cat: 'passive' },
};

export function getPart(key: string): Part {
    const part = PARTS[key];
    if (!part) throw new Error('part not found: ' + key);
    return part;
}

export const PART_COUNT = Object.keys(PARTS).length;
