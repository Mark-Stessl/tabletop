import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installKeyPress } from './ui/keyPress';
import '@fontsource/fredoka/latin-700.css';
import './ui/tailwind.css';
import './ui/components.css';
import './ui/styles.css';

// After a new deploy an open tab still asks for the old code chunks, which are gone: reload once
// to pick up the new build (the room comes back from the session). At most once a minute.
window.addEventListener('vite:preloadError', (e) => {
  try {
    const last = Number(sessionStorage.getItem('chunk-reload') ?? 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem('chunk-reload', String(Date.now()));
  } catch {
    return;
  }
  e.preventDefault();
  location.reload();
});

installKeyPress();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
