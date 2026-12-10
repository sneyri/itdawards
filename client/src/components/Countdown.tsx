import { useCountdown } from '../hooks/useCountdown'
import { pluralize } from '../lib/format'

const cells = [
  { key: 'days', label: 'дней', forms: ['день', 'дня', 'дней'] },
  { key: 'hours', label: 'часов', forms: ['час', 'часа', 'часов'] },
  { key: 'minutes', label: 'минут', forms: ['минута', 'минуты', 'минут'] },
  { key: 'seconds', label: 'секунд', forms: ['секунда', 'секунды', 'секунд'] },
] as const

export function Countdown({ target, label }: { target: string; label?: string }) {
  const timeLeft = useCountdown(target)
  const timeLabel = cells.map(({ key, forms }) => {
    const value = timeLeft[key]
    return value + ' ' + pluralize(value, forms[0], forms[1], forms[2])
  }).join(', ')
  const accessibleLabel = timeLeft.isOver && !label
    ? 'Голосование завершено'
    : (label ?? 'До конца голосования') + ' ' + timeLabel

  return (
    <div className="countdown" role="timer" aria-label={accessibleLabel}>
      {cells.map((cell, index) => (
        <div className="countdown__group" key={cell.key}>
          {index > 0 && (
            <span className="countdown__separator" aria-hidden="true">
              :
            </span>
          )}
          <span className="countdown__cell">
            <span className="countdown__value">
              {String(timeLeft[cell.key]).padStart(2, '0')}
            </span>
            <span className="countdown__unit">{cell.label}</span>
          </span>
        </div>
      ))}
    </div>
  )
}
