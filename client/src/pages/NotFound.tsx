import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { usePageTitle } from '../hooks/usePageTitle'
import { jumpPreparationMs, jumpRecoveryMs } from '../assets/runner/timing'
import { StoryboardMascot } from '../components/StoryboardMascot'
import type { RunnerMotion } from '../components/RunnerCharacter'

type Status = 'ready' | 'playing' | 'over'
type JumpStage = 'ground' | 'prepare' | 'air' | 'land'
const obstacles = [
  { label: '1', kind: 'symbol', unlock: 0 },
  { label: '0', kind: 'symbol', unlock: 0 },
  { label: 'ERR', kind: 'block', unlock: 70 },
  { label: '!', kind: 'symbol', unlock: 0 },
  { label: '404', kind: 'block', unlock: 160 },
  { label: '?', kind: 'symbol', unlock: 0 },
] as const
type Game = {
  status: Status
  score: number
  y: number
  obstacle: number
  obstacleIndex: number
  obstacleCount: number
  bonusCollected: boolean
  distance: number
  velocity: number
  last: number
  stage: JumpStage
  stageMs: number
}

const launchSpeed = 600
const gravity = 1600
const initialSpeed = 32
const maxSpeed = 62

// One obstacle at a time; even at max speed the next arrives after a complete jump.
function obstacleSpeed(score: number) {
  return Math.min(maxSpeed, initialSpeed + score / 10)
}
const fresh = (): Game => ({
  status: 'ready', score: 0, y: 0, obstacle: 110, obstacleIndex: 0, obstacleCount: 0, bonusCollected: false, distance: 0, velocity: 0, last: 0, stage: 'ground', stageMs: 0,
})

function advanceJump(game: Game, deltaMs: number) {
  game.stageMs += deltaMs
  if (game.stage === 'prepare') {
    if (game.stageMs < jumpPreparationMs) return
    deltaMs = game.stageMs - jumpPreparationMs
    game.stage = 'air'
    game.stageMs = deltaMs
    game.velocity = launchSpeed
  }

  if (game.stage === 'air') {
    const dt = deltaMs / 1000
    game.y += (game.velocity - gravity * dt / 2) * dt
    game.velocity -= gravity * dt
    if (game.y <= 0 && game.velocity < 0) {
      game.y = 0
      game.velocity = 0
      game.stage = 'land'
      game.stageMs = 0
    }
  } else if (game.stage === 'land' && game.stageMs >= jumpRecoveryMs) {
    game.stage = 'ground'
    game.stageMs = 0
  }
}

function motionFor(game: Game): RunnerMotion {
  if (game.status === 'ready') return { phase: 'idle' }
  if (game.status === 'over') return { phase: 'lose' }
  if (game.stage === 'ground') return { phase: 'run' }
  return { phase: game.stage, time: game.stageMs }
}

export function NotFound() {
  usePageTitle('Страница не найдена')
  const game = useRef<Game>(fresh())
  const field = useRef<HTMLButtonElement>(null)
  const obstacle = useRef<HTMLSpanElement>(null)
  const [view, setView] = useState<Game>(fresh)
  const jump = useCallback(() => {
    let s = game.current
    if (s.status !== 'playing') {
      s = game.current = { ...fresh(), status: 'playing' }
    }
    if (s.stage === 'ground' || s.stage === 'land') {
      s.stage = 'prepare'
      s.stageMs = 0
      setView({ ...s })
    }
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
        advanceJump(s, dt * 1000)
        const travel = obstacleSpeed(s.score) * dt
        s.obstacle -= travel
        s.distance += travel
        s.score += dt * 10
        if (s.obstacle < -(100 * (obstacle.current?.offsetWidth ?? 40) / (field.current?.clientWidth || 1)) - 2) {
          s.obstacle = 105 + Math.random() * 20
          s.obstacleCount += 1
          s.bonusCollected = false
          do {
            s.obstacleIndex = (s.obstacleIndex + 1) % obstacles.length
          } while (s.score < obstacles[s.obstacleIndex].unlock)
        }
        const width = field.current?.clientWidth ?? 0
        const mobile = window.matchMedia('(max-width: 600px)').matches
        const spriteWidth = mobile ? 54 : 65
        const spriteHeight = mobile ? 68 : 82
        const base = mobile ? 14 : 8
        const playerLeft = width * 0.14 + spriteWidth * 5 / 32
        const playerRight = playerLeft + spriteWidth * 10 / 32
        const playerBottom = base + (spriteHeight - spriteWidth) / 2 + spriteWidth * 12 / 32 + s.y
        const obstacleWidth = obstacle.current?.offsetWidth ?? 0
        const obstacleHeight = obstacle.current?.offsetHeight ?? 0
        const obstacleLeft = width * s.obstacle / 100 + obstacleWidth * 0.15
        const obstacleRight = obstacleLeft + obstacleWidth * 0.7
        const obstacleBottom = 27 + obstacleHeight * 0.15
        const obstacleTop = obstacleBottom + obstacleHeight * 0.7
        const playerTop = playerBottom + spriteWidth * 10 / 32
        const bonusLeft = width * s.obstacle / 100 + obstacleWidth / 2 - 12
        if (s.obstacleCount % 2 === 1 && !s.bonusCollected &&
          bonusLeft + 24 > playerLeft && bonusLeft < playerRight &&
          playerTop > 117 && playerBottom < 141) {
          s.bonusCollected = true
          s.score += 25
        }
        if (width > 0 && obstacleWidth > 0 && obstacleHeight > 0 &&
          obstacleRight > playerLeft && obstacleLeft < playerRight &&
          obstacleTop > playerBottom && obstacleBottom < playerTop) {
          s.status = 'over'
          s.velocity = Math.min(s.velocity, 0)
        }
        setView({ ...s })
      } else if (s.status === 'over' && s.y > 0) {
        const dt = s.last ? Math.min((time - s.last) / 1000, .035) : 0
        s.last = time
        s.y = Math.max(0, s.y + s.velocity * dt - gravity * dt * dt / 2)
        s.velocity -= gravity * dt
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
      <p className="eyebrow">Ошибка 404</p>
      <h1>Черт! Такой страницы <em>нету!</em></h1>
      <p>Зато вы теперь можете поиграть</p>
      <div className="lost-game">
        <div className="lost-game__top"><span>НЕВЕРНЫЙ ПУТЬ / 404</span><span>СЧЁТ <strong>{Math.floor(view.score).toString().padStart(4, '0')}</strong></span></div>
        <button
          ref={field}
          type="button"
          className="lost-game__field"
          onPointerDown={(event) => {
            if (event.isPrimary && event.button === 0) jump()
          }}
          onClick={(event) => {
            // Keyboard activation and assistive technologies produce a click without a pointer.
            if (event.detail === 0) jump()
          }}
          aria-label="Начать игру или прыгнуть"
        >
          <span className="lost-game__signal" aria-hidden="true">// ПУТЬ НЕ НАЙДЕН <span>·</span> ПОИСК МАРШРУТА</span>
          <span className="lost-game__track" style={{ backgroundPositionX: `${-view.distance * (field.current?.clientWidth ?? 0) / 100}px` }} aria-hidden="true" />
          <StoryboardMascot motion={motionFor(view)} height={view.y} />
          <span ref={obstacle} className={`lost-game__obstacle lost-game__obstacle--${obstacles[view.obstacleIndex].kind}${obstacles[view.obstacleIndex].label === '404' ? ' lost-game__obstacle--glitch' : ''}`} style={{ left: `${view.obstacle}%` }} aria-hidden="true">{obstacles[view.obstacleIndex].label}</span>
          {view.status === 'playing' && view.obstacleCount % 2 === 1 && !view.bonusCollected &&
            <span className="lost-game__bonus" style={{ left: `calc(${view.obstacle}% + ${(obstacle.current?.offsetWidth ?? 40) / 2 - 12}px)` }} aria-hidden="true">+25</span>}
          {view.status !== 'playing' && <span className="lost-game__prompt">{view.status === 'over' ? 'Маршрут прерван' : 'Попробуем найти выход?'}<small>{view.status === 'over' ? 'Нажмите, чтобы начать заново' : 'Нажмите, чтобы начать'}</small></span>}
        </button>
        <span className="sr-only" aria-live="polite">{view.status === 'over' ? `Игра окончена. Счёт: ${Math.floor(view.score)}` : ''}</span>
      </div>
      <div className="not-found__actions"><Link to="/" className="button button--gold"><ArrowLeft size={17} aria-hidden="true" />На главную</Link><Link to="/nominations" className="button button--ghost">К номинациям</Link></div>
    </div>
  </div>
}

