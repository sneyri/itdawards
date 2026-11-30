import type { CSSProperties } from 'react'
import './RunnerCharacter.css'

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

  return (
    <>
      <ellipse className="runner-character__face" cx="38" cy="46" rx="5" ry="3.5" />
      <ellipse className="runner-character__face" cx="83" cy="39" rx="5" ry="3.5" />
      <path className="runner-character__face" d="M28 59 L100 45 Q96 77 72 81 Q47 82 28 59 Z M48 56 L51 72 M65 53 L69 79 M82 49 L86 74" />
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
          {state === 'run' && <Limb kind="leg" side="far" x={57} y={118} joint={15} end={28} width={19} angle={f?.[0]} bend={f?.[1]} />}
          {state === 'run' && <Limb kind="leg" side="near" x={63} y={118} joint={15} end={28} width={19} angle={f?.[2]} bend={f?.[3]} />}

          <g className="runner-character__upper" style={{ transformOrigin: '60px 118px' }}>
            {state === 'run' && <Limb kind="arm" side="far" x={67} y={99} joint={13} end={26} width={16} angle={f?.[4]} bend={f?.[5]} />}
            <path
              className="runner-character__body"
              d={state === 'run' ? "M40 86 Q35 100 40 119 Q60 131 80 119 Q85 100 80 86 Z" : "M40 84 Q24 91 14 106 Q8 117 18 119 Q26 120 38 116 Q29 130 28 141 Q28 151 37 149 Q47 146 59 136 Q70 151 79 151 Q87 151 86 141 L84 116 Q97 122 106 120 Q115 118 109 107 Q101 91 80 84 Z"}
            />
            {state === 'run' && <Limb kind="arm" side="near" x={53} y={99} joint={13} end={26} width={16} angle={f?.[6]} bend={f?.[7]} />}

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
