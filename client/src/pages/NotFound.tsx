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
      if (e.target instanceof HTMLElement && /^(A|BUTTON|INPUT)$/.test(e.target.tagName)) return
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
          <svg className="lost-game__hero" style={{ bottom: `${30 + view.y}px` }} viewBox="0 0 120 150" aria-hidden="true">
            <path d="M42 100 Q20 105 8 100 Q0 98 5 108 Q15 116 42 113 L29 143 Q27 150 34 146 L59 119 L82 146 Q89 150 87 142 L76 113 Q102 116 114 107 Q119 99 110 100 Q96 105 78 100" fill="#eee9ea" stroke="#393036" strokeWidth="3" strokeLinejoin="round" />
            <ellipse cx="60" cy="58" rx="52" ry="52" fill="#f5f1f1" stroke="#393036" strokeWidth="3" />
            <path d="M15 57 Q34 70 46 50 M74 50 Q85 70 105 57 M34 77 Q60 103 86 77 M32 79 L37 74 M83 74 L89 79" fill="none" stroke="#393036" strokeWidth="2.5" strokeLinecap="round" />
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
