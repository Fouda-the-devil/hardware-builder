import type { Plan } from './plan';

export type SimStep = {
    values: Record<string, number>;
    on: Record<string, boolean>;
    line: string;
    primary: { value: number; label: string; unit: string };
};

function wobble(step: number, index: number): number {
    const phase = step * 0.7 + index * 1.7;
    return Math.sin(phase) * 0.55 + Math.sin(phase * 2.3) * 0.3 + Math.cos(phase * 1.1) * 0.25;
}

export function createSim(plan: Plan) {
    const readings = plan.readings;
    let step = 0;

    const values: Record<string, number> = {};
    const offsets: Record<string, number> = {};
    for (const reading of readings) {
        values[reading.key] = reading.start;
        offsets[reading.key] = 0;
    }

    const initial = (): Record<string, boolean> => {
        const on: Record<string, boolean> = {};
        for (const rule of plan.rules) on[rule.key] = false;
        return on;
    };

    const compute = (): Record<string, boolean> => {
        const on: Record<string, boolean> = {};
        for (const rule of plan.rules) {
            const value = values[rule.sensorKey];
            if (value === undefined) {
                on[rule.key] = false;
                continue;
            }
            on[rule.key] = rule.op === '>' ? value > rule.threshold : value < rule.threshold;
        }
        return on;
    };

    const round = (reading: { decimals: number }, value: number): number => {
        const factor = Math.pow(10, reading.decimals);
        return Math.round(value * factor) / factor;
    };

    return {
        reset() {
            step = 0;
            for (const reading of readings) {
                values[reading.key] = reading.start;
                offsets[reading.key] = 0;
            }
        },
        tick(): SimStep {
            step += 1;
            readings.forEach((reading, index) => {
                const span = reading.max - reading.min;
                const period = 16 + index * 5;
                const phase = ((step + index * 4) % period) / period;
                const triangle = phase < 0.5 ? phase * 2 : 2 - phase * 2;
                const raw = reading.min + span * (0.1 + triangle * 0.8) + wobble(step, index) * span * 0.04;
                values[reading.key] = round(reading, Math.max(reading.min, Math.min(reading.max, raw)));
            });

            const on = compute();
            // المضخة بترجّع الرطوبة لفوق، فالمنحنى بيبان كأنه ري حقيقي
            for (const key of Object.keys(offsets)) offsets[key] = offsets[key] * 0.82;
            for (const rule of plan.rules) {
                if (!on[rule.key]) continue;
                if (rule.key !== 'pump' && rule.key !== 'valve') continue;
                if (rule.sensorKey !== 'soil' && rule.sensorKey !== 'water') continue;
                const reading = readings.find((item) => item.key === rule.sensorKey);
                if (!reading) continue;
                const span = reading.max - reading.min;
                offsets[rule.sensorKey] = Math.min(span * 0.45, (offsets[rule.sensorKey] || 0) + span * 0.05);
                values[rule.sensorKey] = round(reading, Math.min(reading.max, values[rule.sensorKey] + offsets[rule.sensorKey]));
            }
            const parts: string[] = [];
            for (const reading of readings) {
                const unit = reading.unit === 'من ١٠٢٤' ? '' : reading.unit;
                parts.push(reading.key + '=' + values[reading.key] + unit);
            }
            for (const rule of plan.rules) parts.push(rule.key + '=' + (on[rule.key] ? 'ON' : 'OFF'));
            const line = '[' + String(step).padStart(2, '0') + '] ' + parts.join('  ');
            const first = readings[0];
            return {
                values: { ...values },
                on,
                line,
                primary: first ? { value: values[first.key], label: first.label, unit: first.unit } : { value: 0, label: '—', unit: '' },
            };
        },
        initial,
    };
}

export type SimRunner = ReturnType<typeof createSim>;

export type Efficiency = {
    batteryLabel: string;
    activeHours: number | null;
    idleHours: number | null;
    plugIn: boolean;
};

export const POWER_SOURCES = [
    { value: 'usb', label: 'USB من اللابتوب', capacity: 0, plugIn: true },
    { value: 'adapter', label: 'محول ٥ فولت', capacity: 0, plugIn: true },
    { value: 'bank10k', label: 'باور بانك ١٠٠٠٠ مللي', capacity: 10000, plugIn: false },
    { value: 'batt18650', label: 'بطارية ١٨٦٥٠ (٢٦٠٠ مللي)', capacity: 2600, plugIn: false },
    { value: 'batt9v', label: 'بطارية ٩ فولت (٥٠٠ مللي)', capacity: 500, plugIn: false },
];

export function computeEfficiency(plan: Plan, sourceValue: string): Efficiency {
    const source = POWER_SOURCES.find((s) => s.value === sourceValue) || POWER_SOURCES[0];
    if (source.plugIn || !source.capacity) {
        return { batteryLabel: source.label, activeHours: null, idleHours: null, plugIn: true };
    }
    const usable = source.capacity * 0.8;
    return {
        batteryLabel: source.label,
        activeHours: plan.currentActive > 0 ? usable / plan.currentActive : null,
        idleHours: plan.currentIdle > 0 ? usable / plan.currentIdle : null,
        plugIn: false,
    };
}

export function formatHours(hours: number | null): string {
    if (hours === null) return '—';
    if (hours >= 48) {
        const days = Math.round(hours / 24);
        return days >= 3 ? `${days} أيام` : `${days} يوم`;
    }
    if (hours >= 1) return `${hours.toFixed(1)} ساعة`;
    return `${Math.round(hours * 60)} دقيقة`;
}
