import { useEffect, useId, useState } from 'react'
import { idleActions, idleBase, lose, loseBlink, run } from '../assets/runner/frames'
import type { Expression, Sprite } from '../assets/runner/frames'
import { clipDuration, frameIndexAt, jumpAir, jumpPreparation, jumpRecovery } from '../assets/runner/timing'
import './RunnerCharacter.css'

const runMs = clipDuration(run)
const idleMs = clipDuration(idleBase)
const loseMs = clipDuration(lose)
const idleVariants = Object.values(idleActions)

export type RunnerMotion =
  | { phase: 'idle' | 'run' | 'lose' }
  | { phase: 'prepare' | 'air' | 'land'; time: number }

function useCycle(phase: RunnerMotion['phase']) {
  const [view, setView] = useState({ phase, frame: run[0], fall: 1 })

  useEffect(() => {
    if (phase !== 'idle' && phase !== 'run' && phase !== 'lose') return
    let id = 0
    let started: number | undefined
    let nextIdle = 1600 + Math.random() * 3400
    let actionStart = 0
    let actionIndex = -1
    let action: Sprite[] | undefined
    let nextBlink = loseMs + 1900 + Math.random() * 2200
    let previous: Sprite | undefined
    let previousFall = -1

    const tick = (now: number) => {
      started ??= now
      const elapsed = now - started
      let frame: Sprite
      let fall = 1
      if (phase === 'idle') {
        if (action && elapsed - actionStart >= clipDuration(action)) {
          action = undefined
          nextIdle = elapsed + 1300 + Math.random() * 3800
        }
        if (!action && elapsed >= nextIdle) {
          const pick = Math.floor(Math.random() * (idleVariants.length - (actionIndex < 0 ? 0 : 1)))
          actionIndex = actionIndex >= 0 && pick >= actionIndex ? pick + 1 : pick
          action = idleVariants[actionIndex]
          actionStart = elapsed
        }
        frame = action ? action[frameIndexAt(action, elapsed - actionStart)] : idleBase[frameIndexAt(idleBase, elapsed % idleMs)]
      } else if (phase === 'run') {
        frame = run[frameIndexAt(run, elapsed % runMs)]
      } else {
        if (elapsed > nextBlink + loseBlink.ms) nextBlink = elapsed + 2000 + Math.random() * 3000
        frame = elapsed >= nextBlink ? loseBlink : lose[frameIndexAt(lose, elapsed)]
        const progress = Math.min(1, elapsed / 400)
        fall = 1 - progress * progress
      }
      if (frame !== previous || fall !== previousFall) {
        setView({ phase, frame, fall })
        previous = frame
        previousFall = fall
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [phase])

  return view.phase === phase ? view : undefined
}

const faceMarks: Record<Expression, string> = {
  calm: 'M-23 1 a3.7 2.8 0 1 0 7.4 0 a3.7 2.8 0 1 0 -7.4 0 M15 -5 a3.7 2.8 0 1 0 7.4 0 a3.7 2.8 0 1 0 -7.4 0 M-29 12 L30 2 Q26 26 9 27 Q-9 29 -29 12 Z M-14 10 L-11 22 M0 7 L3 26 M14 5 L17 24',
  run: 'M1 -4 l13 6 M31 -8 l-11 9 M11 2 l1 3 M23 0 l1 3 M7 14 Q17 20 27 11',
  blink: 'M-23 2 q4 3 8 0 M15 -4 q4 3 8 0 M-5 15 q6 5 12 -1',
  up: 'M-19 -10 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M15 -15 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M-7 10 q5 5 12 0',
  effort: 'M-18 -6 l10 6 -10 4 M20 -8 l-10 8 10 2 M-7 16 q7 -5 15 0',
  surprised: 'M3 -5 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M24 -8 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M15 13 a5 6 0 1 0 10 0 a5 6 0 1 0 -10 0',
  sad: 'M-24 1 q6 3 12 -2 M12 -1 q6 4 12 2 M-8 19 q8 -9 16 -1',
}

const effects = {
  puff: 'M27 132 Q18 127 19 135 Q11 130 10 137 Q1 140 9 145 Q12 151 20 145 Q24 147 26 142',
  impact: 'M23 146 l-8 -5 M19 151 h-9 M108 140 l7 -5 M111 149 l9 -2',
  dizzy: 'M94 37 C106 24 122 30 119 37 C116 43 98 37 102 33 C106 30 119 43 113 47 Q110 50 104 46',
}

export function RunnerSprite({ sprite, className, height }: { sprite: Sprite; className?: string; height?: number }) {
  const gradient = useId()
  return (
    <svg
      className={`runner-character${className ? ` ${className}` : ''}`}
      style={height === undefined ? undefined : { bottom: `${26 + height}px` }}
      viewBox="0 0 128 160"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradient} cx="56%" cy="12%" r="78%">
          <stop className="runner-character__light" />
          <stop className="runner-character__dark" offset="100%" />
        </radialGradient>
      </defs>
      <path className="runner-character__silhouette" d={sprite.outline} fill={`url(#${gradient})`} />
      <path className="runner-character__face" d={faceMarks[sprite.expression]} transform={sprite.face} />
      {sprite.effect && <path className="runner-character__effect" d={effects[sprite.effect]} />}
    </svg>
  )
}

export function RunnerCharacter({ motion, height }: { motion: RunnerMotion; height: number }) {
  const cycle = useCycle(motion.phase)
  let sprite: Sprite
  if (motion.phase === 'prepare') {
    sprite = jumpPreparation[frameIndexAt(jumpPreparation, motion.time)]
  } else if (motion.phase === 'land') {
    sprite = jumpRecovery[frameIndexAt(jumpRecovery, motion.time)]
  } else if (motion.phase === 'air') {
    sprite = jumpAir[frameIndexAt(jumpAir, motion.time)]
  } else {
    sprite = cycle?.frame ?? (motion.phase === 'lose' ? lose[0] : motion.phase === 'run' ? run[0] : idleBase[0])
  }

  return <RunnerSprite sprite={sprite} className="lost-game__hero" height={height * (cycle?.fall ?? 1)} />
}
