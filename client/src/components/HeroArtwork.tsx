import type { CSSProperties } from 'react'
import { Sparkles } from 'lucide-react'

const wordmarkLines = [
  { text: 'ITD', modifier: 'itd' },
  { text: 'AWARDS', modifier: 'awards' },
  { text: '2026', modifier: 'year' },
]

export function HeroBackdrop() {
  return (
    <>
      <div className="hero__glow" aria-hidden="true" />
      <div className="hero__grid-bg" aria-hidden="true" />
      <Sparkles className="hero__spark hero__spark--one" size={22} aria-hidden="true" />
      <Sparkles className="hero__spark hero__spark--two" size={15} aria-hidden="true" />
      <Sparkles className="hero__spark hero__spark--three" size={28} aria-hidden="true" />
      <Sparkles className="hero__spark hero__spark--four" size={13} aria-hidden="true" />
    </>
  )
}

export function HeroWordmark() {
  return (
    <h1 className="hero-wordmark" aria-label="ITD AWARDS 2026">
      {wordmarkLines.map((line, lineIndex) => {
        const offset = wordmarkLines
          .slice(0, lineIndex)
          .reduce((total, item) => total + item.text.length, 0)

        return (
          <span
            className={`hero-wordmark__line hero-wordmark__line--${line.modifier}`}
            aria-hidden="true"
            key={line.text}
          >
            {[...line.text].map((letter, letterIndex) => (
              <span
                className="hero-wordmark__letter"
                style={{ '--letter': offset + letterIndex } as CSSProperties}
                key={`${letter}-${letterIndex}`}
              >
                {letter}
              </span>
            ))}
          </span>
        )
      })}
    </h1>
  )
}
