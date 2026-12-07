import { createRoot } from 'react-dom/client';
import { App } from './App';
import { registerServiceWorker } from './pwa';
import './style.css';

createRoot(document.getElementById('root')!).render(<App />);

// بيسجّل الـservice worker عشان التطبيق يشتغل من غير نت بعد أول فتح (على HTTPS بس).
registerServiceWorker();
