import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronDown, Play, X } from 'lucide-react'
import { EVENT, eventDateLabel } from '../data/event'
import { useCountdown } from '../hooks/useCountdown'
import { useRequest } from '../hooks/useRequest'
import { fetchPublishedResults } from '../lib/awardsApi'
import { formatNumber, pluralize } from '../lib/format'

const channel = 'ktsuper113'
// Минимальная ширина Twitch — 400 px плюс боковые отступы сцены.
const playerFits = window.matchMedia('(min-width: 432px)')
const units = ['дней', 'часов', 'минут', 'секунд']

function Broadcast() {
  const [watching, setWatching] = useState(false)
  const [canEmbed, setCanEmbed] = useState(playerFits.matches)
  useEffect(() => {
    function resize() {
      setCanEmbed(playerFits.matches)
      if (!playerFits.matches) {
        setWatching(false)
      }
    }

    resize()
    playerFits.addEventListener('change', resize)
    return () => playerFits.removeEventListener('change', resize)
  }, [])

  const time = useCountdown(EVENT.ceremonyAt)
  const params = new URLSearchParams({ channel, parent: window.location.hostname, autoplay: 'false' })

  return (
    <>
      {!watching && !time.isOver && (
        <>
          <time dateTime={EVENT.ceremonyAt}>{eventDateLabel(EVENT.ceremonyAt)}</time>
          <p>До начала трансляции</p>
          <div className="broadcast-clock" role="timer">
            {[time.days, time.hours, time.minutes, time.seconds].map((value, index) => (
              <span key={units[index]}>
                <strong>{String(value).padStart(2, '0')}</strong>
                {units[index]}
              </span>
            ))}
          </div>
        </>
      )}
      {!watching && time.isOver && <p className="broadcast-title">Трансляция церемонии</p>}
      {watching && (
        <iframe title="Трансляция ITD Awards на Twitch" allowFullScreen
          src={`https://player.twitch.tv/?${params}`} />
      )}
      <div className="broadcast-actions">
        <a href={`https://www.twitch.tv/${channel}`} target="_blank" rel="noopener noreferrer">
          Перейти на Twitch <ArrowUpRight size={18} />
        </a>
        {canEmbed && <button type="button" aria-expanded={watching} onClick={() => setWatching(!watching)}>
          {watching ? <X size={17} /> : <Play size={16} />}
          {watching ? 'Закрыть плеер' : 'Смотреть здесь'}
        </button>}
      </div>
    </>
  )
}

function Results() {
  const { data, error, reload } = useRequest(fetchPublishedResults, true)
  if (error) {
    return <p className="results-error" role="alert">{error.message} <button type="button" onClick={reload}>Повторить</button></p>
  }
  if (!data) {
    return <p role="status">Загружаем результаты…</p>
  }
  if (!data.length) {
    return <p>Нет опубликованных номинаций.</p>
  }

  return (
    <div className="award-results">
      <p>Места определяются по баллам с учётом веса голосов жюри.</p>
      {data.map(({ id, title, entries }) => {
        const best = entries[0]?.weighted_score ?? 0
        const winners = entries.filter(entry => best > 0 && entry.weighted_score === best)

        return (
          <section key={id}>
            <h3>{title}</h3>
            {winners.map(entry => (
              <p className="award-winner" key={entry.id}>
                {entry.name}
                <small>{formatNumber(entry.weighted_score)} {pluralize(entry.weighted_score, 'балл', 'балла', 'баллов')}</small>
              </p>
            ))}
            {!winners.length && <p>Голосов нет</p>}
            {entries.length > 0 && (
              <details>
                <summary>Все голоса <ChevronDown size={16} /></summary>
                <table aria-label={title}>
                  <thead>
                    <tr><th>Номинант</th><th>Зрители</th><th>Жюри</th><th>Баллы</th></tr>
                  </thead>
                  <tbody>
                    {entries.map(entry => (
                      <tr key={entry.id} className={winners.includes(entry) ? 'is-winner' : undefined}>
                        <th scope="row">{entry.name}</th>
                        <td>{formatNumber(entry.user_votes)}</td>
                        <td>{formatNumber(entry.jury_votes)}</td>
                        <td>{formatNumber(entry.weighted_score)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </section>
        )
      })}
    </div>
  )
}

export function Ceremony({ published, onEditionClick }: { published: boolean; onEditionClick: () => void }) {
  return (
    <div className={published ? 'ceremony published' : 'ceremony'}>
      <div className="ceremony-stage">
        <button type="button" className="ceremony-year" onClick={onEditionClick}>2026</button>
        <h1><img src="/awards.svg" alt="ITD Awards" /></h1>
        {published ? <h2>Итоги премии</h2> : <Broadcast />}
      </div>
      {published && <Results />}
    </div>
  )
}
