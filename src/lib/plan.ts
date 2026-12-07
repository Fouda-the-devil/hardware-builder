import { BOARDS } from './boards';
import type { Board, BoardId } from './boards';
import { getPart } from './parts';
import type { Part } from './parts';
import { extractFeatures } from './features';
import type { Feature } from './features';
import { assemble } from './assemble';
import type { PinRow, Reading, Rule } from './assemble';

export type PlanPart = { part: Part; qty: number; role: string };

export type Plan = {
    idea: string;
    board: Board;
    source: 'rules' | 'ai';
    model?: string;
    simNote?: string;
    features: Feature[];
    title: string;
    summary: string;
    parts: PlanPart[];
    signalRows: PinRow[];
    powerRows: PinRow[];
    pinMap: Record<string, string>;
    libraries: string[];
    steps: string[];
    assumptions: string[];
    warnings: string[];
    notes: string[];
    code: string;
    readings: Reading[];
    rules: Rule[];
    cost: number;
    currentActive: number;
    currentIdle: number;
    complexity: { score: number; label: string; reasons: string[] };
};

function pinName(key: string): string {
    return key.toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_PIN';
}

function varType(key: string): string {
    if (key === 'temp' || key === 'current') return 'float';
    if (key === 'weight') return 'long';
    return 'int';
}

function shortUnit(key: string): string {
    const map: Record<string, string> = { soil: '%', temp: 'C', gas: '', motion: '', distance: 'cm', light: '', flame: '', water: '%', access: '', weight: 'g', current: 'A', count: '', button: '' };
    return map[key] || '';
}

function readLines(reading: Reading, board: Board, pinMap: Record<string, string>): string[] {
    const v = reading.varName;
    const analog = board.analogMax;
    switch (reading.key) {
        case 'soil':
            return [
                '  int ' + v + ' = map(analogRead(' + pinName('soil') + '), ' + analog + ', 0, 0, 100);',
                '  ' + v + ' = constrain(' + v + ', 0, 100);',
            ];
        case 'temp':
            return [
                '  float ' + v + ' = dht.readTemperature();',
                '  if (isnan(' + v + ')) {',
                '    Serial.println("DHT read failed");',
                '    delay(2000);',
                '    return;',
                '  }',
            ];
        case 'gas':
            return ['  int ' + v + ' = analogRead(' + pinName('gas') + ');'];
        case 'motion':
            return ['  int ' + v + ' = digitalRead(' + pinName('motion') + ') ? 100 : 0;'];
        case 'distance':
            return [
                '  digitalWrite(' + pinName('trig') + ', LOW);',
                '  delayMicroseconds(2);',
                '  digitalWrite(' + pinName('trig') + ', HIGH);',
                '  delayMicroseconds(10);',
                '  digitalWrite(' + pinName('trig') + ', LOW);',
                '  long duration = pulseIn(' + pinName('echo') + ', HIGH, 30000);',
                '  int ' + v + ' = duration * 0.034 / 2;',
                '  if (' + v + ' == 0) ' + v + ' = 200;',
            ];
        case 'light':
            return ['  int ' + v + ' = analogRead(' + pinName('light') + ');'];
        case 'flame':
            return ['  int ' + v + ' = digitalRead(' + pinName('flame') + ') == LOW ? 100 : 0;'];
        case 'water':
            return [
                '  int ' + v + ' = map(analogRead(' + pinName('water') + '), 0, ' + analog + ', 0, 100);',
                '  ' + v + ' = constrain(' + v + ', 0, 100);',
            ];
        case 'access':
            if (pinMap.rfid_ss) {
                return [
                    '  int ' + v + ' = 0;',
                    '  if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial()) {',
                    '    bool match = true;',
                    '    for (byte i = 0; i < 4; i++) {',
                    '      if (rfid.uid.uidByte[i] != allowedUid[i]) match = false;',
                    '    }',
                    '    if (match) ' + v + ' = 100;',
                    '    rfid.PICC_HaltA();',
                    '  }',
                ];
            }
            return [
                '  int ' + v + ' = 0;',
                '  char key = keypad.getKey();',
                '  if (key) {',
                '    if (key == \'#\') {',
                '      if (entered == "1234") ' + v + ' = 100;',
                '      entered = "";',
                '    } else if (key != \'*\') {',
                '      entered += key;',
                '    }',
                '  }',
            ];
        case 'weight':
            return ['  long ' + v + ' = scale.get_units(5);'];
        case 'current':
            return [
                '  int rawCurrent = analogRead(' + pinName('current') + ');',
                '  float ' + v + ' = ((rawCurrent * (' + (board.logic.startsWith('3.3') ? '3.3' : '5.0') + ' / ' + analog + '.0)) - 2.5) / 0.185;',
                '  if (' + v + ' < 0) ' + v + ' = -' + v + ';',
            ];
        case 'count':
            return [
                '  static int ' + v + ' = 0;',
                '  static bool lastIn = HIGH;',
                '  static bool lastOut = HIGH;',
                '  bool nowIn = digitalRead(' + pinName('ir1') + ');',
                '  bool nowOut = digitalRead(' + pinName('ir2') + ');',
                '  if (lastIn == HIGH && nowIn == LOW) ' + v + '++;',
                '  if (lastOut == HIGH && nowOut == LOW) ' + v + '--;',
                '  if (' + v + ' < 0) ' + v + ' = 0;',
                '  lastIn = nowIn;',
                '  lastOut = nowOut;',
            ];
        case 'button':
            return ['  int ' + v + ' = digitalRead(' + pinName('button') + ') == LOW ? 100 : 0;'];
        default:
            return ['  int ' + v + ' = 0;'];
    }
}

function decideLines(rule: Rule, board: Board): string[] {
    const value = rule.sensorKey + 'Value';
    const onConst = rule.key.toUpperCase() + '_ON';
    const offConst = rule.key.toUpperCase() + '_OFF';
    const state = rule.key + 'On';
    const lines: string[] = [];
    lines.push('  // ' + rule.label + ': ' + rule.on + ' لما القراءة ' + (rule.op === '>' ? 'تعدّي' : 'تقل عن') + ' الحد');
    lines.push('  if (' + value + ' ' + rule.op + ' ' + onConst + ') ' + state + ' = true;');
    lines.push('  if (' + value + ' ' + (rule.op === '>' ? '<' : '>') + ' ' + offConst + ') ' + state + ' = false;');

    if (rule.key === 'servo') {
        lines.push('  doorServo.write(' + state + ' ? 90 : 0);');
    } else if (rule.key === 'motor') {
        lines.push('  digitalWrite(' + pinName('in1') + ', ' + state + ' ? HIGH : LOW);');
        lines.push('  digitalWrite(' + pinName('in2') + ', LOW);');
        lines.push('  analogWrite(' + pinName('en') + ', ' + state + ' ? 200 : 0);');
    } else if (rule.key === 'stepper') {
        lines.push('  if (' + state + ') myStepper.step(100);');
    } else if (rule.key === 'strip') {
        lines.push('  strip.fill(' + state + ' ? strip.Color(255, 170, 0) : 0);');
        lines.push('  strip.show();');
    } else {
        lines.push('  digitalWrite(' + pinName(rule.key) + ', ' + state + ' ? HIGH : LOW);');
    }
    return lines;
}

function displayLines(readings: Reading[], rules: Rule[], has: { lcd: boolean; oled: boolean; seven: boolean }): string[] {
    const first = readings[0];
    const second = readings[1];
    const rule = rules[0];
    const lines: string[] = [];
    if (has.lcd) {
        lines.push('  lcd.clear();');
        lines.push('  lcd.setCursor(0, 0);');
        lines.push('  lcd.print("' + first.key + ': ");');
        lines.push('  lcd.print(' + first.varName + ');');
        if (shortUnit(first.key)) lines.push('  lcd.print("' + shortUnit(first.key) + '");');
        lines.push('  lcd.setCursor(0, 1);');
        if (second) {
            lines.push('  lcd.print("' + second.key + ': ");');
            lines.push('  lcd.print(' + second.varName + ');');
        } else if (rule) {
            lines.push('  lcd.print("' + rule.key + ': ");');
            lines.push('  lcd.print(' + rule.key + 'On ? "ON " : "OFF");');
        } else {
            lines.push('  lcd.print("ready");');
        }
    }
    if (has.oled) {
        lines.push('  display.clearDisplay();');
        lines.push('  display.setTextSize(1);');
        lines.push('  display.setTextColor(SSD1306_WHITE);');
        lines.push('  display.setCursor(0, 0);');
        lines.push('  display.print("' + first.key + ': ");');
        lines.push('  display.print(' + first.varName + ');');
        if (shortUnit(first.key)) lines.push('  display.print("' + shortUnit(first.key) + '");');
        if (second) {
            lines.push('  display.setCursor(0, 16);');
            lines.push('  display.print("' + second.key + ': ");');
            lines.push('  display.print(' + second.varName + ');');
        }
        if (rule) {
            lines.push('  display.setCursor(0, 32);');
            lines.push('  display.print("' + rule.key + ': ");');
            lines.push('  display.print(' + rule.key + 'On ? "ON" : "OFF");');
        }
        lines.push('  display.display();');
    }
    if (has.seven) {
        lines.push('  seg.showNumberDec(' + first.varName + ');');
    }
    return lines;
}

export function buildPlan(idea: string, boardId: BoardId): Plan {
    const board = BOARDS[boardId];
    const features = extractFeatures(idea);
    const asm = assemble(features, board);
    const ids = new Set(features.map((f) => f.id));
    const displayKey = ids.has('lcd') ? 'lcd' : ids.has('oled') ? 'oled' : '';

    const analogScale = board.analogMax / 1023;
    if (analogScale !== 1) {
        for (const reading of asm.readings) {
            if (reading.key !== 'gas' && reading.key !== 'light') continue;
            reading.min = Math.round(reading.min * analogScale);
            reading.max = Math.round(reading.max * analogScale);
            reading.start = Math.round(reading.start * analogScale);
        }
        for (const rule of asm.rules) {
            if (rule.sensorKey !== 'gas' && rule.sensorKey !== 'light') continue;
            rule.threshold = Math.round(rule.threshold * analogScale);
        }
    }

    const parts: PlanPart[] = asm.parts.map((line) => ({ part: getPart(line.key), qty: line.qty, role: line.role }));
    const cost = parts.reduce((sum, line) => sum + line.part.price * line.qty, board.price);
    const currentActive = parts.reduce((sum, line) => sum + line.part.iMa * line.qty, board.boardCurrent);
    const currentIdle = parts.reduce((sum, line) => sum + line.part.iIdle * line.qty, board.boardCurrent);

    const includes = asm.libraries.filter((lib) => lib !== 'Wire.h');
    const includeBlock = asm.libraries.length ? asm.libraries.map((lib) => '#include <' + lib + '>').join('\n') : '';

    const pinDefs: string[] = [];
    for (const key of Object.keys(asm.pinMap)) {
        if (key === 'keypad') continue;
        pinDefs.push('const int ' + pinName(key) + ' = ' + asm.pinMap[key] + ';');
    }
    if (asm.pinMap.keypad) {
        const pins = asm.pinMap.keypad.split(',');
        pinDefs.push('const int KEYPAD_PINS[8] = {' + pins.join(', ') + '};');
    }

    const limitDefs: string[] = [];
    for (const rule of asm.rules) {
        const base = asm.readings.find((r) => r.key === rule.sensorKey);
        const span = base ? (base.max - base.min) * 0.08 : 2;
        const margin = Math.max(1, Math.round(span));
        const offValue = rule.op === '>' ? rule.threshold - margin : rule.threshold + margin;
        limitDefs.push('const int ' + rule.key.toUpperCase() + '_ON = ' + rule.threshold + ';   // ' + rule.label + ' ' + rule.on);
        limitDefs.push('const int ' + rule.key.toUpperCase() + '_OFF = ' + offValue + ';  // ' + rule.label + ' ' + rule.off);
    }

    const globals: string[] = [];
    if (ids.has('dht')) globals.push('DHT dht(' + pinName('dht') + ', DHT22);');
    if (displayKey === 'lcd') globals.push('LiquidCrystal_I2C lcd(0x27, 16, 2);');
    if (displayKey === 'oled') globals.push('Adafruit_SSD1306 display(128, 64, &Wire, -1);');
    if (ids.has('seven')) globals.push('TM1637Display seg(' + pinName('seven_clk') + ', ' + pinName('seven_dio') + ');');
    if (asm.pinMap.rfid_ss) {
        globals.push('MFRC522 rfid(' + pinName('rfid_ss') + ', ' + pinName('rfid_rst') + ');');
        globals.push('// UID الكارت المسموح — اقرا كارتك وغيّر الأرقام دي');
        globals.push('byte allowedUid[4] = {0xDE, 0xAD, 0xBE, 0xEF};');
    }
    if (asm.pinMap.keypad) {
        globals.push('char keys[4][4] = {');
        globals.push("  {'1','2','3','A'},");
        globals.push("  {'4','5','6','B'},");
        globals.push("  {'7','8','9','C'},");
        globals.push("  {'*','0','#','D'}");
        globals.push('};');
        globals.push('byte rowPins[4] = {KEYPAD_PINS[0], KEYPAD_PINS[1], KEYPAD_PINS[2], KEYPAD_PINS[3]};');
        globals.push('byte colPins[4] = {KEYPAD_PINS[4], KEYPAD_PINS[5], KEYPAD_PINS[6], KEYPAD_PINS[7]};');
        globals.push('Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, 4, 4);');
        globals.push('String entered = "";');
    }
    if (ids.has('weight')) globals.push('HX711 scale;');
    if (ids.has('servo')) globals.push('Servo doorServo;');
    if (ids.has('stepper')) globals.push('Stepper myStepper(200, ' + pinName('st1') + ', ' + pinName('st2') + ', ' + pinName('st3') + ', ' + pinName('st4') + ');');
    if (ids.has('strip')) globals.push('Adafruit_NeoPixel strip(8, ' + pinName('strip') + ', NEO_GRB + NEO_KHZ800);');
    if (ids.has('bluetooth')) globals.push('SoftwareSerial bt(' + pinName('bt_rx') + ', ' + pinName('bt_tx') + ');');
    if (ids.has('wifi') && boardId !== 'esp32') globals.push('SoftwareSerial esp(' + pinName('esp_rx') + ', ' + pinName('esp_tx') + ');');
    if (ids.has('nrf')) globals.push('RF24 radio(' + pinName('nrf_ce') + ', ' + pinName('nrf_csn') + ');');
    for (const rule of asm.rules) globals.push('bool ' + rule.key + 'On = false;');

    const setup: string[] = [];
    setup.push('  Serial.begin(9600);');
    for (const key of Object.keys(asm.pinMap)) {
        if (key === 'keypad') continue;
        const signal = asm.signals.find((s) => s.key === key);
        const mode = signal && (signal.kind === 'digital_in' || signal.kind === 'analog_in') ? 'INPUT' : 'OUTPUT';
        if (signal && signal.kind === 'pwm_out') setup.push('  pinMode(' + pinName(key) + ', OUTPUT);');
        else if (signal && (signal.kind === 'digital_out' || signal.kind === 'digital_in' || signal.kind === 'analog_in')) setup.push('  pinMode(' + pinName(key) + ', ' + mode + ');');
    }
    if (asm.pinMap.keypad) setup.push('  pinMode(KEYPAD_PINS[0], INPUT_PULLUP);  // الكيباد بيظبط باقي البِنات بنفسه');
    if (ids.has('dht')) setup.push('  dht.begin();');
    if (displayKey === 'lcd') {
        setup.push('  lcd.init();');
        setup.push('  lcd.backlight();');
    }
    if (displayKey === 'oled') {
        setup.push('  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);');
        setup.push('  display.clearDisplay();');
    }
    if (ids.has('seven')) {
        setup.push('  seg.setBrightness(5);');
        setup.push('  seg.clear();');
    }
    if (asm.pinMap.rfid_ss) {
        setup.push('  SPI.begin();');
        setup.push('  rfid.PCD_Init();');
    }
    if (ids.has('weight')) {
        setup.push('  scale.begin(' + pinName('hx_dt') + ', ' + pinName('hx_sck') + ');');
        setup.push('  scale.set_scale(2280.f);  // عاير الرقم ده بوزن معروف');
        setup.push('  scale.tare();');
    }
    if (ids.has('servo')) setup.push('  doorServo.attach(' + pinName('servo') + ');');
    if (ids.has('stepper')) setup.push('  myStepper.setSpeed(60);');
    if (ids.has('strip')) {
        setup.push('  strip.begin();');
        setup.push('  strip.setBrightness(80);');
        setup.push('  strip.show();');
    }
    if (ids.has('bluetooth')) setup.push('  bt.begin(9600);');
    if (ids.has('wifi') && boardId !== 'esp32') setup.push('  esp.begin(115200);');
    if (ids.has('wifi') && boardId === 'esp32') {
        setup.push('  WiFi.begin("اسم الشبكة", "الباسورد");');
        setup.push('  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }');
        setup.push('  Serial.println(WiFi.localIP());');
    }
    if (ids.has('nrf')) {
        setup.push('  radio.begin();');
        setup.push('  radio.openWritingPipe(0xF0F0F0F0E1LL);');
        setup.push('  radio.setPALevel(RF24_PA_LOW);');
    }

    const readSection: string[] = [];
    for (const reading of asm.readings) {
        readSection.push(...readLines(reading, board, asm.pinMap));
        readSection.push('');
    }
    const decideSection: string[] = [];
    for (const rule of asm.rules) {
        decideSection.push(...decideLines(rule, board));
        decideSection.push('');
    }
    const showSection = displayLines(asm.readings, asm.rules, { lcd: displayKey === 'lcd', oled: displayKey === 'oled', seven: ids.has('seven') });

    const serial: string[] = [];
    for (const reading of asm.readings) {
        serial.push(`  Serial.print("${reading.key}="); Serial.print(${reading.varName}); Serial.print("${shortUnit(reading.key)}  ");`);
    }
    for (const rule of asm.rules) {
        serial.push(`  Serial.print("${rule.key}="); Serial.print(${rule.key}On ? "ON" : "OFF"); Serial.print("  ");`);
    }
    serial.push('  Serial.println();');

    const code = [
        '/*',
        '  ' + (asm.summary || 'مشروع هاردوير'),
        '  البورد: ' + board.name + ' — منطق ' + board.logic,
        '  الحدود كلها فوق في أول الكود. عدّلها بعد أول تجربة حقيقية.',
        '  اتولّد بمحرك قواعد Hardware Builder، مش موديل ذكاء اصطناعي.',
        '*/',
        '',
        includeBlock,
        '',
        '// ===== البِنات =====',
        pinDefs.join('\n'),
        '',
        '// ===== الحدود =====',
        limitDefs.length ? limitDefs.join('\n') : '// مفيش حدود، الكود بيقرا بس.',
        '',
        '// ===== الحساسات والمكتبات =====',
        globals.join('\n'),
        '',
        'void setup() {',
        setup.join('\n'),
        '}',
        '',
        'void loop() {',
        '  // ١) قراءة الحساسات',
        readSection.join('\n').trimEnd(),
        '',
        '  // ٢) القرار',
        decideSection.length ? decideSection.join('\n').trimEnd() : '  // مفيش مخرج يتحكم فيه.',
        '',
        '  // ٣) العرض والسيريال',
        showSection.length ? showSection.join('\n') : '',
        serial.join('\n'),
        '',
        '  delay(1000);',
        '}',
        '',
    ].join('\n');

    const steps: string[] = [
        'افصل الكهرباء وحطّ البورد على بورد التجارب.',
        'وصّل الأرضي المشترك بين البورد وكل المكونات اللي ليها تغذية خارجية.',
        'ابدأ بالحساسات: وصّل كل حساس على البِن اللي في جدول الإشارات.',
        asm.rules.length ? 'وصّل المخارج (' + asm.rules.map((r) => r.label).join(' و') + ') بعد الحساسات، وجرّب كل واحد لوحده.' : 'مفيش مخرج في المشروع، فالتوصيل بيخلص عند الحساسات.',
        'ارفع الكود وافتح السيريال مونيتور على ٩٦٠٠، وشوف القراءات بتتغير.',
        'عدّل الحدود في أول الكود بعد ما تشوف القراءة الحقيقية عندك.',
    ];
    if (ids.has('weight')) steps.push('حطّ وزن معروف على الخلية وعاير رقم set_scale قبل الاستخدام.');
    if (ids.has('rfid')) steps.push('اقرا كارتك الأول واطبع الـUID في السيريال، وبعدين حطه في allowedUid.');

    const assumptions: string[] = [
        'المحرك بيقرا الكلمات اللي في وصفك ويجمّع المكونات منها. مفيش موديل ذكاء اصطناعي بيولّد من الصفر، فلو الكلمة مش في القاموس مش هتتقرا.',
        'الأرقام الكهربائية (فولت وتيار) من داتاشيت المكونات الشائعة، والقياس الحقيقي بيختلف بنسبة بسيطة.',
        'الأسعار تقديرية للسوق المصري ومتغيرة، ومش متضمنة شحن ولا ضريبة.',
        'الكود بيتولّد من نفس المكونات المختارة، وكل موديول بيضيف الإعداد والقراءة بتاعته. الكود مش متجمّع ولا مترجم هنا.',
    ];
    if (board.id === 'esp32') assumptions.push('ESP32 بمنطق ٣.٣ فولت: أي حساس بيطلّع ٥ فولت محتاج مقسم جهد قبل البِن الرقمي.');

    const outLabels = asm.rules.map((r) => r.label);
    const readingLabels = asm.readings.map((r) => r.label);
    const title = outLabels.length ? 'نظام ' + outLabels.join(' و') : 'قراءة ' + (readingLabels.join(' و') || 'حساس');

    const reasons = [
        parts.length + ' مكوّن',
        asm.libraries.length ? asm.libraries.length + ' مكتبة' : 'من غير مكتبات خارجية',
        asm.rules.length + ' مخرج متحكم فيه',
        asm.readings.length + ' قراءة',
    ];
    let score = 2 + parts.length + asm.libraries.length * 2 + asm.rules.length * 2 + asm.readings.length;
    if (displayKey) score += 3;
    if (board.id === 'esp32') score += 1;
    const label = score <= 14 ? 'بسيط' : score <= 24 ? 'متوسط' : 'متقدم';

    return {
        idea,
        board,
        source: 'rules',
        features,
        title,
        summary: asm.summary,
        parts,
        signalRows: asm.signalRows,
        powerRows: asm.powerRows,
        pinMap: asm.pinMap,
        libraries: asm.libraries,
        steps,
        assumptions,
        warnings: asm.warnings,
        notes: asm.notes,
        code,
        readings: asm.readings,
        rules: asm.rules,
        cost,
        currentActive: Math.round(currentActive),
        currentIdle: Math.round(currentIdle),
        complexity: { score, label, reasons },
    };
}
