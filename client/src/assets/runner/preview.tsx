import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { RunnerSprite } from '../../components/RunnerCharacter'
import { clipDuration, frameIndexAt } from './timing'
import { idleActions, idleBase, jump, lose, run } from './frames'
import './preview.css'

const clips = [
  { name: 'Ожидание · дыхание', frames: idleBase, loop: true },
  { name: 'Ожидание · перенос веса', frames: idleActions.weight, loop: true },
  { name: 'Ожидание · постукивание', frames: idleActions.tap, loop: true },
  { name: 'Ожидание · взгляд вверх', frames: idleActions.look, loop: true },
  { name: 'Ожидание · моргание', frames: idleActions.blink, loop: true },
  { name: 'Ожидание · садится и пукает', frames: idleActions.sit, loop: true },
  { name: 'Ожидание · грустит', frames: idleActions.sad, loop: true },
  { name: 'Бег', frames: run, loop: true },
  { name: 'Прыжок', frames: jump, loop: false },
  { name: 'Проигрыш', frames: lose, loop: false },
]

export function Preview() {
  const [selection, setSelection] = useState(7)
  const [playing, setPlaying] = useState(true)
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [onion, setOnion] = useState(false)
  const clip = clips[selection]
  const duration = clipDuration(clip.frames)
  const index = frameIndexAt(clip.frames, time)
  const previous = clip.frames[index - 1] ?? (clip.loop ? clip.frames.at(-1) : undefined)
  const next = clip.frames[index + 1] ?? (clip.loop ? clip.frames[0] : undefined)
  const finished = !clip.loop && time >= duration

  useEffect(() => {
    if (!playing || finished) return
    let id = 0
    let last: number | undefined
    const tick = (now: number) => {
      const delta = last === undefined ? 0 : Math.min(now - last, 50)
      last = now
      setTime((current) => clip.loop ? (current + delta * speed) % duration : Math.min(current + delta * speed, duration))
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, finished, duration, clip.loop, speed])

  function seek(target: number) {
    const clamped = clip.loop
      ? (target + clip.frames.length) % clip.frames.length
      : Math.max(0, Math.min(target, clip.frames.length - 1))
    setPlaying(false)
    setTime(clipDuration(clip.frames.slice(0, clamped)))
  }

  return (
    <main>
      <a href="/unknown">Открыть игру на странице 404</a>
      <h1>Раскадровка маскота</h1>
      <div className="controls">
        <label>Анимация <select value={selection} onChange={(e) => {
          setSelection(Number(e.target.value))
          setTime(0)
        }}>
          {clips.map((item, i) => <option value={i} key={item.name}>{item.name}</option>)}
        </select></label>
        <button type="button" onClick={() => {
          if (finished) setTime(0)
          setPlaying(finished || !playing)
        }}>{playing && !finished ? 'Пауза' : 'Воспроизвести'}</button>
        <button type="button" onClick={() => seek(index - 1)}>Предыдущий кадр</button>
        <button type="button" onClick={() => seek(index + 1)}>Следующий кадр</button>
        <label>Скорость <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
          {[0.25, 0.5, 1, 1.5, 2].map((rate) => <option value={rate} key={rate}>{rate}×</option>)}
        </select></label>
        <label><input type="checkbox" checked={onion} onChange={(e) => setOnion(e.target.checked)} /> Соседние кадры</label>
      </div>
      <div className="stage">
        <span className="stage-ground" aria-hidden="true" />
        <RunnerSprite sprite={clip.frames[index]} />
        {onion && previous && <RunnerSprite sprite={previous} className="ghost ghost--previous" />}
        {onion && next && <RunnerSprite sprite={next} className="ghost ghost--next" />}
      </div>
      <p>Кадр {index + 1} из {clip.frames.length} · {clip.frames[index].ms} мс</p>
      <div className="frames" aria-label="Все кадры выбранной анимации">
        {clip.frames.map((sprite, i) => (
          <button type="button" key={i} onClick={() => seek(i)} aria-pressed={i === index} aria-label={`Кадр ${i + 1}`}>
            <RunnerSprite sprite={sprite} />
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
    </main>
  )
}

if (import.meta.env.DEV) createRoot(document.getElementById('root')!).render(<Preview />)
