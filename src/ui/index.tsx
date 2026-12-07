/*
 * واجهة المشروع: مكونات العرض (كارت، مجموعات، أزرار، جداول، رسوم).
 * React عادي + CSS في ui.css، من غير أي مكتبة خارجية.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import './ui.css';

type Base = { children?: ReactNode; className?: string };

/* ------------------------------------------------------------------ */
/* حالة محفوظة على الجهاز                                              */
/* ------------------------------------------------------------------ */

export type LocalStateInfo = {
    ready: boolean;
    status: 'loading' | 'saved' | 'saving' | 'unavailable' | 'error';
    message: string;
};

export function useLocalState(key: string, initial: string): [string, (next: string) => void, LocalStateInfo] {
    const [value, setValue] = useState(initial);
    const [ready, setReady] = useState(false);
    const [status, setStatus] = useState<LocalStateInfo['status']>('loading');
    const [message, setMessage] = useState('');

    useEffect(() => {
        let stored: string | null = null;
        try {
            stored = window.localStorage.getItem(key);
        } catch {
            setReady(true);
            setStatus('unavailable');
            setMessage('المتصفح مش بيسمح بالحفظ، فالتغييرات دي شغالة طول ما الصفحة مفتوحة بس.');
            return;
        }
        if (stored !== null) setValue(stored);
        setReady(true);
        setStatus('saved');
        setMessage('');
    }, [key]);

    const set = useCallback(
        (next: string) => {
            setValue(next);
            try {
                window.localStorage.setItem(key, next);
                setStatus('saved');
                setMessage('');
            } catch {
                setStatus('unavailable');
                setMessage('المتصفح مش بيسمح بالحفظ، فالتغييرات دي شغالة طول ما الصفحة مفتوحة بس.');
            }
        },
        [key],
    );

    return [value, set, { ready, status, message }];
}

/* ------------------------------------------------------------------ */
/* الهيكل                                                              */
/* ------------------------------------------------------------------ */

export function FileCard({ children, lang, dir, className }: Base & { lang?: string; dir?: 'rtl' | 'ltr'; width?: 'fluid' | 'phone' }) {
    return (
        <div className={['file-card', className].filter(Boolean).join(' ')} lang={lang} dir={dir}>
            {children}
        </div>
    );
}

export function Header({ title, fact, factKnown, intro }: { title: string; fact?: string; factKnown?: boolean; intro?: string }) {
    return (
        <header className="file-header">
            <div>
                <h1 className="file-title">{title}</h1>
                {fact ? <p className={['file-fact-line', factKnown ? 'is-known' : ''].filter(Boolean).join(' ')}>{fact}</p> : null}
                {intro ? <p className="file-intro">{intro}</p> : null}
            </div>
        </header>
    );
}

export function Group({ label, heading, children }: Base & { label?: string; heading?: boolean | string }) {
    return (
        <section className="file-group">
            {label ? <p className="file-group-label">{label}</p> : null}
            {heading ? <h2 className="file-group-heading">{typeof heading === 'string' ? heading : label}</h2> : null}
            {children}
        </section>
    );
}

export function Closing({ children }: Base) {
    return <footer className="file-closing">{children}</footer>;
}

/* ------------------------------------------------------------------ */
/* نص                                                                 */
/* ------------------------------------------------------------------ */

export function Paragraph({ children }: Base) {
    return <p className="file-p">{children}</p>;
}

export function Heading({ children, sub }: Base & { sub?: string }) {
    return (
        <div className="file-heading">
            <h3>{children}</h3>
            {sub ? <p className="file-caption">{sub}</p> : null}
        </div>
    );
}

export function Bullets({ items }: { items: ReactNode[] }) {
    return (
        <ul className="file-bullets">
            {items.map((item, index) => (
                <li key={index}>{item}</li>
            ))}
        </ul>
    );
}

export function KeySentence({ children }: Base) {
    return <blockquote className="file-key">{children}</blockquote>;
}

export function Caption({ children }: Base) {
    return <p className="file-caption">{children}</p>;
}

export function Callout({ title, tone = 'note', children }: Base & { title?: string; tone?: 'note' | 'warning' | 'danger' }) {
    return (
        <div className={['file-callout', 'is-' + tone].join(' ')}>
            {title ? <p className="file-callout-title">{title}</p> : null}
            <div className="file-callout-body">{children}</div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* قوايم وفواصل                                                        */
/* ------------------------------------------------------------------ */

export function Rows({ children }: Base) {
    return <div className="file-rows">{children}</div>;
}

export function Row({
    number,
    name,
    detail,
    value,
    valueKnown,
}: {
    number?: number;
    name: ReactNode;
    detail?: ReactNode;
    value?: ReactNode;
    valueKnown?: boolean;
    thumbnail?: { src: string; alt: string };
}) {
    return (
        <div className="file-row">
            {number ? <span className="file-row-n">{number}</span> : null}
            <div className="file-row-main">
                <span className="file-row-name">{name}</span>
                {detail ? <span className="file-row-detail">{detail}</span> : null}
            </div>
            {value !== undefined ? <span className={['file-row-value', valueKnown ? 'is-known' : ''].filter(Boolean).join(' ')}>{value}</span> : null}
        </div>
    );
}

export function Facts({ items }: { items: { label: string; value: ReactNode; valueKnown?: boolean }[] }) {
    return (
        <dl className="file-facts">
            {items.map((item) => (
                <div className="file-fact" key={item.label}>
                    <dt>{item.label}</dt>
                    <dd className={item.valueKnown ? 'is-known' : ''}>{item.value}</dd>
                </div>
            ))}
        </dl>
    );
}

/* ------------------------------------------------------------------ */
/* أدوات                                                              */
/* ------------------------------------------------------------------ */

export function FileButton({
    children,
    onClick,
    variant = 'secondary',
    compact,
    disabled,
    selected,
    type = 'button',
    title,
}: Base & {
    onClick?: () => void;
    variant?: 'primary' | 'secondary';
    compact?: boolean;
    disabled?: boolean;
    selected?: boolean;
    type?: 'button' | 'submit';
    title?: string;
}) {
    return (
        <button
            type={type}
            className={['file-button', 'is-' + variant, compact ? 'is-compact' : '', selected ? 'is-selected' : ''].filter(Boolean).join(' ')}
            onClick={onClick}
            disabled={disabled}
            aria-pressed={selected === undefined ? undefined : selected}
            title={title}
        >
            {children}
        </button>
    );
}

async function writeClipboard(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        /* بنكمّل على الطريقة القديمة */
    }
    try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(area);
        return ok;
    } catch {
        return false;
    }
}

export function CopyButton({
    text,
    label,
    variant = 'secondary',
    compact,
}: {
    text: string;
    label: string;
    variant?: 'primary' | 'secondary';
    compact?: boolean;
}) {
    const [state, setState] = useState<'idle' | 'done' | 'fail'>('idle');
    const timer = useRef<number | null>(null);

    const copy = async () => {
        const ok = await writeClipboard(text);
        setState(ok ? 'done' : 'fail');
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setState('idle'), 1800);
    };

    useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

    return (
        <FileButton variant={variant} compact={compact} onClick={() => { void copy(); }}>
            {state === 'done' ? 'اتنسخ' : state === 'fail' ? 'النسخ مش متاح' : label}
        </FileButton>
    );
}

export function DownloadButton({
    text,
    filename,
    label,
    mime = 'text/plain;charset=utf-8',
    variant = 'secondary',
    compact,
}: {
    text: string;
    filename: string;
    label: string;
    mime?: string;
    variant?: 'primary' | 'secondary';
    compact?: boolean;
}) {
    const download = () => {
        const blob = new Blob([text], { type: mime });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    return (
        <FileButton variant={variant} compact={compact} onClick={download}>
            {label}
        </FileButton>
    );
}

export function TextField({
    label,
    value,
    onChange,
    dir,
    placeholder,
    title,
    type = 'text',
    id,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    dir?: 'rtl' | 'ltr';
    placeholder?: string;
    title?: string;
    type?: string;
    id?: string;
}) {
    return (
        <div className="file-control">
            <label className="file-control-label" htmlFor={id}>
                {label}
            </label>
            <input
                id={id}
                className="file-field"
                type={type}
                dir={dir}
                value={value}
                title={title}
                placeholder={placeholder}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => onChange(event.target.value)}
            />
        </div>
    );
}

export function ChoiceRow({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: { value: string; label: string }[];
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="file-choice">
            <span className="file-control-label">{label}</span>
            <div className="file-choice-row" role="group" aria-label={label}>
                {options.map((option) => (
                    <FileButton key={option.value} compact selected={option.value === value} onClick={() => onChange(option.value)}>
                        {option.label}
                    </FileButton>
                ))}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* رسوم                                                               */
/* ------------------------------------------------------------------ */

export type Point = { x: number; label: string; value: number; valueLabel: string };

export function LineChart({ label, xName, data, range }: { label: string; xName?: string; data: Point[]; range?: [number, number] }) {
    const width = 600;
    const height = 200;
    const padX = 44;
    const padY = 18;
    const min = range ? range[0] : Math.min(...data.map((point) => point.value));
    const max = range ? range[1] : Math.max(...data.map((point) => point.value));
    const span = max - min || 1;
    const firstX = data[0]?.x ?? 0;
    const lastX = data[data.length - 1]?.x ?? firstX + 1;
    const spanX = lastX - firstX || 1;
    const px = (x: number) => padX + ((x - firstX) / spanX) * (width - padX - 8);
    const py = (value: number) => padY + (1 - (value - min) / span) * (height - padY * 2);
    const path = data.map((point, index) => `${index === 0 ? 'M' : 'L'}${px(point.x).toFixed(1)},${py(point.value).toFixed(1)}`).join(' ');
    const last = data[data.length - 1];

    return (
        <figure className="file-chart">
            <figcaption className="file-chart-head">
                <span>{label}</span>
                {last ? <span className="file-chart-readout">{last.valueLabel}</span> : null}
            </figcaption>
            <svg className="file-line-plot" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
                {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                    const y = padY + step * (height - padY * 2);
                    return <line key={step} x1={padX} x2={width - 8} y1={y} y2={y} className="file-chart-grid" />;
                })}
                <text x={padX - 8} y={padY + 4} className="file-chart-tick" textAnchor="end">{max}</text>
                <text x={padX - 8} y={height - padY + 4} className="file-chart-tick" textAnchor="end">{min}</text>
                <path d={path} className="file-chart-line" />
                {last ? <circle cx={px(last.x)} cy={py(last.value)} r={3.5} className="file-chart-dot" /> : null}
            </svg>
            {xName ? <p className="file-caption">{xName} · {data.length} نقطة</p> : null}
        </figure>
    );
}

export function BarChart({ label, data }: { label: string; data: { label: string; value: number; valueLabel?: string }[] }) {
    const max = Math.max(1, ...data.map((row) => row.value));
    return (
        <figure className="file-chart">
            <figcaption className="file-chart-head">
                <span>{label}</span>
            </figcaption>
            <div className="file-bars">
                {data.map((row) => (
                    <div className="file-bar" key={row.label}>
                        <span className="file-bar-label">{row.label}</span>
                        <span className="file-bar-track">
                            <span className="file-bar-fill" style={{ width: Math.max(2, (row.value / max) * 100) + '%' }} />
                        </span>
                        <span className="file-bar-value">{row.valueLabel ?? String(row.value)}</span>
                    </div>
                ))}
            </div>
        </figure>
    );
}
