export type BoardId = 'uno' | 'nano' | 'esp32';

export type Board = {
    id: BoardId;
    name: string;
    logic: string;
    mcu: string;
    clock: string;
    digital: string[];
    pwm: string[];
    analogIn: string[];
    i2c: [string, string];
    spi: string[];
    analogMax: number;
    maxPin: number;
    pinCurrent: number;
    boardCurrent: number;
    price: number;
    notes: string[];
};

export const BOARDS: Record<BoardId, Board> = {
    uno: {
        id: 'uno',
        name: 'أردوينو أونو R3',
        logic: '5 فولت',
        mcu: 'ATmega328P',
        clock: '16 ميجاهرتز',
        digital: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'],
        pwm: ['3', '5', '6', '9', '10', '11'],
        analogIn: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'],
        i2c: ['A4', 'A5'],
        spi: ['10', '11', '12', '13'],
        analogMax: 1023,
        maxPin: 19,
        pinCurrent: 20,
        boardCurrent: 50,
        price: 450,
        notes: [
            'منطق ٥ فولت: أي حساس ٣.٣ فولت بيشتغل عادي، والعكس مش صحيح.',
            'أقصى تيار من البِن ٢٠ مللي، ومجموع البِنات ٢٠٠ مللي.',
        ],
    },
    nano: {
        id: 'nano',
        name: 'أردوينو نانو',
        logic: '5 فولت',
        mcu: 'ATmega328P',
        clock: '16 ميجاهرتز',
        digital: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'],
        pwm: ['3', '5', '6', '9', '10', '11'],
        analogIn: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'],
        i2c: ['A4', 'A5'],
        spi: ['10', '11', '12', '13'],
        analogMax: 1023,
        maxPin: 21,
        pinCurrent: 20,
        boardCurrent: 20,
        price: 320,
        notes: [
            'نفس منطق الأونو بس أصغر وأخف على البطارية.',
            'بيتركّب على بورد تجارب، مناسب للمشاريع اللي هتتنقل.',
        ],
    },
    esp32: {
        id: 'esp32',
        name: 'ESP32 DevKit V1',
        logic: '3.3 فولت',
        mcu: 'ESP32-WROOM-32',
        clock: '240 ميجاهرتز',
        digital: ['2', '4', '5', '13', '14', '15', '16', '17', '18', '19', '21', '22', '23', '25', '26', '27', '32', '33'],
        pwm: ['2', '4', '5', '13', '14', '15', '16', '17', '18', '19', '21', '22', '23', '25', '26', '27', '32', '33'],
        analogIn: ['34', '35', '32', '33'],
        i2c: ['21', '22'],
        spi: ['5', '18', '19', '23'],
        analogMax: 4095,
        maxPin: 39,
        pinCurrent: 12,
        boardCurrent: 110,
        price: 550,
        notes: [
            'منطق ٣.٣ فولت: ممنوع تدخل ٥ فولت على بِن رقمي، لازم مقسم جهد.',
            'واي فاي وبلوتوث مدمجين، بس التيار أعلى من الأونو بكتير.',
            'البِنات ٦ إلى ١١ محجوزة للفلاش ومش متاحة.',
        ],
    },
};

export const BOARD_IDS: BoardId[] = ['uno', 'nano', 'esp32'];

export function pinLabel(board: Board, pin: string): string {
    if (pin.startsWith('A')) return pin;
    return board.id === 'esp32' ? `GPIO ${pin}` : `D${pin}`;
}

export function pinNumber(board: Board, pin: string): number {
    if (pin.startsWith('A')) return 14 + Number(pin.slice(1));
    return Number(pin);
}

export function isAnalogPin(board: Board, pin: string): boolean {
    return board.analogIn.includes(pin);
}

export function isPwmPin(board: Board, pin: string): boolean {
    return board.pwm.includes(pin);
}

export function pinExists(board: Board, pin: string): boolean {
    if (pin.startsWith('A')) return board.analogIn.includes(pin);
    const n = Number(pin);
    if (!Number.isFinite(n) || n < 0) return false;
    if (board.id === 'esp32') return board.digital.includes(pin) || board.analogIn.includes(pin);
    return n >= 0 && n <= board.maxPin;
}
