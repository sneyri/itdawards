import {createRoot} from 'react-dom/client'
import {WinterApp} from './ui/WinterApp.tsx'
import './style.css'
import './ui/winter.css'
import './ui/broadcast.css'

createRoot(document.getElementById('root')!).render(<WinterApp/>)
