/*
 * تجهيز التطبيق للتثبيت على الموبايل:
 * - manifest + service worker (في مجلد public) عشان يشتغل كتطبيق ملء الشاشة ومن غير نت.
 * - زر تثبيت بيظهر لما المتصفح يسمح بيه (أندرويد/كروم). على آيفون التثبيت من زر المشاركة.
 */
import { useEffect, useState } from 'react';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

export function registerServiceWorker(): void {
    if (!('serviceWorker' in navigator)) return;
    // file:// مفيهوش service worker، و HTTP مش المشفّر بيرفض التسجيل.
    if (!/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
            /* التسجيل بيفشل على HTTP العادي أو لو الملف مش موجود، والتطبيق بيفضل شغال عادي. */
        });
    });
}

export function isStandalone(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches || (window.navigator as { standalone?: boolean }).standalone === true;
}

export function isIos(): boolean {
    const agent = window.navigator.userAgent;
    return /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && 'ontouchend' in document);
}

export function useInstallPrompt(): { canInstall: boolean; install: () => void } {
    const [event, setEvent] = useState<InstallPrompt | null>(null);
    const [installed, setInstalled] = useState(false);

    useEffect(() => {
        const onPrompt = (raw: Event) => {
            raw.preventDefault();
            setEvent(raw as InstallPrompt);
        };
        const onInstalled = () => setInstalled(true);
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, []);

    const install = () => {
        if (!event) return;
        void event.prompt();
        void event.userChoice.finally(() => setEvent(null));
    };

    return { canInstall: Boolean(event) && !installed, install };
}
