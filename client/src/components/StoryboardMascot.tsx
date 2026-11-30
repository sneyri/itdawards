import { useEffect, useState } from 'react'
import type { RunnerMotion } from './RunnerCharacter'

export function StoryboardMascot({ motion, height }: { motion: RunnerMotion; height: number }) {
  const phase = motion.phase === 'prepare' || motion.phase === 'air' || motion.phase === 'land' ? 'jump' : motion.phase
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    if (phase !== 'idle' && phase !== 'run') return
    let id = 0
    let start: number | undefined
    const tick = (time: number) => {
      start ??= time
      setFrame(Math.floor((time - start) / (phase === 'run' ? 120 : 300)) % 4)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [phase])

  const index = phase === 'idle' || phase === 'run' ? frame : 0
  const raised = motion.phase === 'run' && index % 2 === 1
  return <img className={`lost-game__hero storyboard-mascot storyboard-mascot--${motion.phase}${motion.phase === 'run' ? ` storyboard-mascot--run-${index + 1}` : ''}${raised ? ' storyboard-mascot--raised' : ''}`} style={{ bottom: `calc(var(--mascot-base) + ${height}px)` }} src={`/mascot/${phase}-${index + 1}.png`} alt="" aria-hidden="true" draggable={false} />
}
