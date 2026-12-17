import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';

import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { applyThemeToDocument, getInitialTheme } from './hooks/useTheme';
import './index.css';

// Apply Light/Dark Liquid Glass theme immediately before first paint (CSP-safe, zero inline script)
applyThemeToDocument(getInitialTheme());

// Register offline-first PWA service worker with silent auto-updates
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
