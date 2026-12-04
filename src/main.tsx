import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource-variable/figtree';
import '@fontsource/rakkas/latin-400.css';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
