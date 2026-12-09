import { createRoot } from 'react-dom/client';
import { WinterApp } from './ui/WinterApp.tsx';
import './style.css';
import './ui/winter.css';
import './ui/messenger-wallpaper.css';
import './ui/event-theme.css';
import './ui/broadcast.css';
import './ui/world-observation.css';
createRoot(document.getElementById('root')!).render(<WinterApp />);
