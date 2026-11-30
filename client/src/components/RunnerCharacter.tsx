import type { CSSProperties } from 'react'
import './RunnerCharacter.css'

// run0..run5 оставлены для совместимости со старым кодом игры.
// Все они превращаются в одно состояние 'run', а цикл бега теперь крутит CSS.
type Pose = 'idle' | 'jump' | 'hit' | 'run' | `run${0 | 1 | 2 | 3 | 4 | 5}`
type State = 'idle' | 'jump' | 'hit' | 'run'
type Side = 'near' | 'far' // near — ближняя к зрителю сторона, far — дальняя (темнее и позади)
type Layer = 'outline' | 'fill'

// Ключевые рисунки полного бегового цикла: бедро, голень, плечо, предплечье.
const RUN_FRAMES = [
  [-42, 8, 38, 82, 42, -50, -60, -80, -2],
  [-20, 12, 25, 92, 22, -55, -35, -80, 3],
  [5, 20, 3, 85, -5, -65, -5, -70, 5],
  [28, 25, -22, 48, -28, -78, 22, -55, 0],
  [38, 82, -42, 8, -60, -80, 42, -50, -2],
  [25, 92, -20, 12, -35, -80, 22, -55, 3],
  [3, 85, 5, 20, -5, -70, -5, -65, 5],
  [-22, 48, 28, 25, 22, -55, -28, -78, 0],
] as const

const OUTLINE = 2.6 // толщина обводки с каждой стороны, в единицах viewBox
const LAYERS: Layer[] = ['outline', 'fill']

type LimbProps = {
  kind: 'leg' | 'arm'
  side: Side
  x: number // где крепится к телу (плечо или бедро)
  y: number
  joint: number // длина верхнего сегмента: колено / локоть
  end: number // длина всей конечности: стопа / кисть
  width: number
  angle?: number
  bend?: number
}

// Конечность рисуется дважды с одинаковой анимацией: сначала обводка, потом заливка.
// Так на колене и локте не появляется лишняя линия внутри ноги или руки.
function Limb({ kind, side, x, y, joint, end, width, angle, bend }: LimbProps) {
  const upper = kind === 'leg' ? 'leg' : 'arm'
  const lower = kind === 'leg' ? 'shin' : 'forearm'
  const lowerPath = kind === 'leg' ? `M0 ${joint} L0 ${end} L7 ${end}` : `M0 ${joint} L0 ${end}`

  return (
    <g transform={`translate(${x} ${y})`}>
      {LAYERS.map(layer => {
        const pathClass = `runner-character__limb runner-character__limb--${layer} runner-character__limb--${side}`
        const w = layer === 'outline' ? width + OUTLINE * 2 : width
        return (
          <g key={layer} className={`runner-character__${upper} runner-character__${upper}--${side}`} style={angle === undefined ? undefined : { transform: `rotate(${angle}deg)` }}>
            <path className={pathClass} strokeWidth={w} d={`M0 0 L0 ${joint}`} />
            <g
              className={`runner-character__${lower} runner-character__${lower}--${side}`}
              style={{ transformOrigin: `0px ${joint}px`, ...(bend === undefined ? {} : { transform: `rotate(${bend}deg)` }) }}
            >
              <path className={pathClass} strokeWidth={w} d={lowerPath} />
            </g>
          </g>
        )
      })}
    </g>
  )
}

function Face({ state }: { state: State }) {
  if (state === 'hit') {
    return (
      <>
        <path className="runner-character__face" d="M39 44 l10 8 -10 1 M81 44 l-10 8 10 1" />
        <path className="runner-character__face" d="M50 73 Q60 65 70 73" />
      </>
    )
  }

  // В беге лицо повёрнуто на три четверти вправо, по ходу движения.
  if (state === 'run') {
    return (
      <>
        <path className="runner-character__face" d="M58 38 L76 44 M101 38 L85 44" />
        <ellipse className="runner-character__eye" cx="68" cy="51" rx="3.3" ry="4.3" />
        <ellipse className="runner-character__eye" cx="91" cy="51" rx="2.8" ry="4" />
        <path className="runner-character__face" d="M72 67 Q84 74 96 64" />
      </>
    )
  }

  return (
    <>
      <ellipse className="runner-character__eye" cx="44" cy="49" rx="3.3" ry="4.3" />
      <ellipse className="runner-character__eye" cx="76" cy="49" rx="3.3" ry="4.3" />
      <path className="runner-character__face" d="M48 65 Q60 75 73 64" />
    </>
  )
}

export function RunnerCharacter({
  pose,
  height,
  frame = 0,
}: {
  pose: Pose
  height: number
  frame?: number
}) {
  const state: State = pose === 'idle' || pose === 'jump' || pose === 'hit' ? pose : 'run'

  const style = { bottom: `${30 + height}px` } as CSSProperties
  const f = state === 'run' ? RUN_FRAMES[frame % RUN_FRAMES.length] : undefined

  return (
    <svg
      className={`lost-game__hero runner-character runner-character--${state}`}
      style={style}
      viewBox="0 0 120 155"
      aria-hidden="true"
    >
      <g className="runner-character__squash" style={{ transformOrigin: '60px 151px' }}>
        <g className="runner-character__rig" style={f ? { transform: `translateY(${f[8]}px)` } : undefined}>
          {/* Порядок = глубина: дальняя нога, ближняя нога, затем верх тела */}
          <Limb kind="leg" side="far" x={57} y={118} joint={15} end={28} width={14} angle={f?.[0]} bend={f?.[1]} />
          <Limb kind="leg" side="near" x={63} y={118} joint={15} end={28} width={14} angle={f?.[2]} bend={f?.[3]} />

          <g className="runner-character__upper" style={{ transformOrigin: '60px 118px' }}>
            <Limb kind="arm" side="far" x={67} y={99} joint={13} end={26} width={11} angle={f?.[4]} bend={f?.[5]} />
            <path
              className="runner-character__body"
              d="M46 89 Q43 105 47 121 Q60 128 73 121 Q77 105 74 89 Z"
            />
            <Limb kind="arm" side="near" x={53} y={99} joint={13} end={26} width={11} angle={f?.[6]} bend={f?.[7]} />

            <g className="runner-character__head" style={{ transformOrigin: '60px 92px' }}>
              <path
                className="runner-character__skull"
                d="M10 51 C10 22 31 8 60 8 C89 8 110 24 110 51 C110 72 98 86 78 91 Q69 94 60 94 Q50 94 42 91 C22 86 10 72 10 51 Z"
              />
              <Face state={state} />
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}
