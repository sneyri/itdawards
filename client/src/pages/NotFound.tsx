import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { usePageTitle } from '../hooks/usePageTitle'

type Status = 'ready' | 'playing' | 'over'
type Game = { status: Status; score: number; y: number; obstacle: number; velocity: number; last: number }
const fresh = (): Game => ({ status: 'ready', score: 0, y: 0, obstacle: 110, velocity: 0, last: 0 })

export function NotFound() {
  usePageTitle('Страница не найдена')
  const game = useRef<Game>(fresh())
  const [view, setView] = useState<Game>(fresh)
  const jump = useCallback(() => {
    let s = game.current
    if (s.status !== 'playing') {
      s = game.current = { ...fresh(), status: 'playing' }
      setView({ ...s })
    }
    if (s.y <= 0) s.velocity = 600
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!['Space', 'ArrowUp'].includes(e.code) || e.repeat) return
      if (e.target instanceof HTMLElement && e.target.closest('a, input, textarea, select, button:not(.lost-game__field)')) return
      e.preventDefault()
      jump()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [jump])
  useEffect(() => {
    let id = 0
    const tick = (time: number) => {
      const s = game.current
      if (s.status === 'playing') {
        const dt = s.last ? Math.min((time - s.last) / 1000, .035) : 0
        s.last = time
        s.velocity -= 1600 * dt
        s.y = Math.max(0, s.y + s.velocity * dt)
        s.obstacle -= (32 + Math.min(s.score / 80, 15)) * dt
        s.score += dt * 10
        if (s.obstacle < -10) s.obstacle = 105 + Math.random() * 20
        if (s.obstacle > 13 && s.obstacle < 23 && s.y < 48) s.status = 'over'
        setView({ ...s })
      } else s.last = 0
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])
  const pose = view.status === 'over' ? 'hit' : view.y > 0 ? 'jump' : view.status === 'playing' ? 'run' : 'idle'
  const limbs: Record<string | number, string> = {
    idle: 'M43 91 Q20 91 16 106 Q15 113 29 110 L41 106 Q32 125 33 139 Q34 148 43 144 L59 132 L75 144 Q84 150 86 140 L83 107 Q99 114 106 108 Q111 102 100 94 L82 88 Z',
    jump: 'M43 91 Q25 88 13 77 Q5 72 7 82 Q12 100 34 107 Q26 117 20 126 Q16 134 25 135 Q41 134 59 122 Q75 134 91 135 Q100 134 95 126 L83 107 Q105 99 111 82 Q113 72 105 77 Q94 88 80 91 Z',
    hit: 'M43 91 Q23 90 15 105 Q12 114 27 111 L40 107 L29 137 Q28 146 38 143 L59 131 L81 143 Q91 147 89 137 L82 107 Q97 112 105 106 Q110 100 99 94 L81 88 Z',
  }
  return <div className="not-found">
    <span className="not-found__ghost" aria-hidden="true">404</span>
    <div className="container not-found__inner">
      <p className="eyebrow">Ошибка 404 · небольшая пауза</p>
      <h1>Потерялись <em>в эфире.</em></h1>
      <p>Такой страницы нет. Пока ищем дорогу, перепрыгивайте препятствия вместе с нашим героем.</p>
      <div className="lost-game">
        <div className="lost-game__top"><span>БЕГ ПО ЭФИРУ</span><span>СЧЁТ {Math.floor(view.score).toString().padStart(4, '0')}</span></div>
        <button type="button" className="lost-game__field" onClick={jump} aria-label="Начать игру или прыгнуть">
          <span className="lost-game__star" aria-hidden="true">✦</span>
          <svg className={`lost-game__hero lost-game__hero--${pose}`} style={{ bottom: `${30 + view.y}px` }} viewBox="0 0 120 150" aria-hidden="true">
            {pose === 'run' ? <g className="runner-body">
              <path className="runner-leg runner-leg--back" d="M53 112 Q43 127 34 138" />
              <path className="runner-leg runner-leg--front" d="M67 112 Q78 126 86 138" />
              <path className="runner-arm runner-arm--back" d="M43 94 Q27 95 18 105" />
              <path className="runner-arm runner-arm--front" d="M79 94 Q94 95 103 105" />
              <path d="M43 87 Q38 103 44 119 Q60 126 78 119 Q84 103 79 87 Z" fill="#242027" stroke="#f2e9da" strokeWidth="4" strokeLinejoin="round" />
            </g> : <path d={limbs[pose]} fill="#242027" stroke="#f2e9da" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />}
            <path d="M12 55 C12 23 31 10 61 10 C90 10 108 27 108 55 C108 83 90 96 61 96 C31 96 12 82 12 55 Z" fill="#242027" stroke="#f2e9da" strokeWidth="4" />
            {pose === 'hit' ? <path d="M32 43 l9 9 m0 -9 l-9 9 M77 43 l9 9 m0 -9 l-9 9" fill="none" stroke="#f2e9da" strokeWidth="3" strokeLinecap="round" /> : <><ellipse cx="37" cy="47" rx="5" ry="4" fill="none" stroke="#f2e9da" strokeWidth="3" /><ellipse cx="82" cy="40" rx="5" ry="4" fill="none" stroke="#f2e9da" strokeWidth="3" /></>}
            <path d={pose === 'hit' ? 'M43 77 Q60 65 78 77' : 'M25 61 Q61 59 96 48 Q91 79 68 82 Q43 84 25 61 Z'} fill="none" stroke="#f2e9da" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            {pose !== 'hit' && <path d="M45 60 L49 76 M62 57 L65 81 M79 53 L82 77" fill="none" stroke="#f2e9da" strokeWidth="2.5" />}
          </svg>
          <span className="lost-game__obstacle" style={{ left: `${view.obstacle}%` }} aria-hidden="true">✦</span>
          {view.status !== 'playing' && <span className="lost-game__prompt">{view.status === 'over' ? 'Попробовать ещё раз' : 'Начать игру'}<small>Нажмите здесь или пробел</small></span>}
        </button>
        <p className="lost-game__hint" aria-live="polite">{view.status === 'over' ? `Игра окончена · счёт: ${Math.floor(view.score)}` : 'Пробел, стрелка вверх или нажатие — прыжок'}</p>
      </div>
      <div className="not-found__actions"><Link to="/" className="button button--gold"><ArrowLeft size={17} aria-hidden="true" />На главную</Link><Link to="/nominations" className="button button--ghost">К номинациям</Link></div>
    </div>
  </div>
}

