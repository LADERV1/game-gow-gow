import {createRoot} from 'react-dom/client';
import { preloadDuneShade } from './render/heroes/duneShade';
import App from './App.tsx';
import '@fontsource-variable/figtree';
import '@fontsource/rakkas/latin-400.css';
import './index.css';

const root = document.getElementById('root')!;
void preloadDuneShade().then(async () => {
  const mode = new URLSearchParams(location.search).get('explore');
  if (mode === '1' || mode === 'shade') {
    const {openWorld} = await import('./explore/openWorld');
    openWorld(root,mode === 'shade' ? 'dune_shade' : 'ember_mage');
  } else {
    createRoot(root).render(<App />);
  }
});
