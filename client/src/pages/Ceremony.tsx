import { Countdown } from '../components/Countdown'
import { HeroBackdrop, HeroWordmark } from '../components/HeroArtwork'
import { EVENT, eventDateLabel } from '../data/event'
import { usePageTitle } from '../hooks/usePageTitle'

const broadcastLabel = 'До начала трансляции'

export function Ceremony() {
  usePageTitle('ITD AWARDS 2026')

  return (
    <section className="hero ceremony-hero">
      <HeroBackdrop />
      <div className="container hero__inner">
        <HeroWordmark />
        <p className="ceremony-hero__date">
          <time dateTime={EVENT.ceremonyAt}>{eventDateLabel(EVENT.ceremonyAt)}</time>
        </p>
        <div className="ceremony-hero__countdown">
          <p className="ceremony-hero__countdown-label">{broadcastLabel}</p>
          <Countdown target={EVENT.ceremonyAt} label={broadcastLabel} />
        </div>
      </div>
    </section>
  )
}
