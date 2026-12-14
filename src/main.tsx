import { createRoot } from 'react-dom/client';
import { installPointerShim } from './pointerShim';
import './styles.css';
import './runtime';
import { App } from './ui/App';

// Touch: kein Kontextmenü, kein Doppeltipp-Zoom, kein Pinch-Zoom der Oberfläche.
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('gesturestart', (e) => e.preventDefault());
window.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false },
);

installPointerShim();
createRoot(document.getElementById('root')!).render(<App />);
