import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { setPreloaderProgress } from './utils/preloader';

setPreloaderProgress(35);

const isNewYearEntry =
  typeof window !== 'undefined' && window.location.search.includes('theme=newyear2027');

// Preload Three.js core and ONLY the initial tab's 3D scene for strict tab splitting.
void import('three').then(() => {
  setPreloaderProgress(58);
});
if (isNewYearEntry) {
  void import('./components/NewYear2027Scene').then(() => {
    setPreloaderProgress(78);
  });
} else {
  void import('./three/bouquetScene').then(() => {
    setPreloaderProgress(78);
  });
}

createRoot(document.getElementById('root')!).render(<App />);
