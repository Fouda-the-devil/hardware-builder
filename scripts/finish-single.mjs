// بعد build:single، الملف الواحد بيتسمى hardware-builder.html عشان يبقى أوضح للفتح بالدبل كليك.
import { rename, stat } from 'node:fs/promises';

const dir = new URL('../standalone/', import.meta.url);
try {
    await stat(new URL('index.html', dir));
    await rename(new URL('index.html', dir), new URL('hardware-builder.html', dir));
    console.log('standalone/hardware-builder.html جاهز');
} catch {
    console.log('مفيش ملف واحد اتبني — شوف أخطاء البناء فوق.');
}
