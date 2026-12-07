import type { Plan } from './plan';

export type Wifi = { code: string; steps: string[]; pin: string; note: string };

export function wifiSnippet(plan: Plan): Wifi {
    const output = plan.signalRows.find((row) => row.kind === 'خرج') || plan.signalRows[0];
    const pin = output ? output.boardPin : '2';
    const name = output ? output.partName : 'الحمل';
    const code = [
        '// التحكم من الموبايل على نفس شبكة الواي فاي (ESP32 بس)',
        '#include <WiFi.h>',
        '#include <WebServer.h>',
        '',
        'const char* WIFI_NAME = "اسم الشبكة";',
        'const char* WIFI_PASS = "باسورد الشبكة";',
        'const int LOAD_PIN = ' + pin + '; // ' + name,
        '',
        'WebServer server(80);',
        '',
        'void handleOn() {',
        '  digitalWrite(LOAD_PIN, HIGH);',
        '  server.send(200, "text/plain; charset=utf-8", "ON");',
        '}',
        '',
        'void handleOff() {',
        '  digitalWrite(LOAD_PIN, LOW);',
        '  server.send(200, "text/plain; charset=utf-8", "OFF");',
        '}',
        '',
        'void setupWifi() {',
        '  pinMode(LOAD_PIN, OUTPUT);',
        '  WiFi.begin(WIFI_NAME, WIFI_PASS);',
        '  while (WiFi.status() != WL_CONNECTED) {',
        '    delay(500);',
        '  }',
        '  server.on("/on", handleOn);',
        '  server.on("/off", handleOff);',
        '  server.begin();',
        '}',
        '',
        'void loopWifi() {',
        '  server.handleClient();',
        '}',
    ].join('\n');

    return {
        code,
        pin,
        note: 'الكود ده قطعة تتضاف للسكتش: نادي setupWifi() مرة في setup، و loopWifi() في آخر loop.',
        steps: [
            'غيّر WIFI_NAME وWIFI_PASS لبيانات شبكتك (ESP32 بيشتغل على ٢.٤ جيجا بس).',
            'حط الكود في نفس السكتش، ونادي setupWifi() في setup و loopWifi() في loop.',
            'ارفع الكود وافتح السيريال مونيتور على ١١٥٢٠٠ عشان تشوف عنوان IP اللي البورد خده.',
            'من الموبايل على نفس الشبكة، افتح http://العنوان/on و /off.',
        ],
    };
}
