import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { setPreloaderProgress } from './utils/preloader';

setPreloaderProgress(35);

// Preload Three.js core and the hero 3D bouquet scene immediately at boot so the
// glowing blooming rose bouquet renders as the golden preloader reaches 100%.
void import('three').then(() => {
  setPreloaderProgress(58);
});
void import('./three/bouquetScene').then(() => {
  setPreloaderProgress(78);
});

createRoot(document.getElementById('root')!).render(<App />);
