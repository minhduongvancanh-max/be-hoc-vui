import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installViewportZoomLock } from './utils/viewportLock';
import './index.css';

installViewportZoomLock();

// Auto-recover once if a new deployment replaced a lazy-loaded JS/CSS chunk while a tab stayed open
window.addEventListener('vite:preloadError', (event) => {
  const key = 'behocvui_preload_reload_ts';
  const last = Number(sessionStorage.getItem(key) || 0);
  if (Date.now() - last > 15_000) {
    event.preventDefault();
    sessionStorage.setItem(key, String(Date.now()));
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  });
}
