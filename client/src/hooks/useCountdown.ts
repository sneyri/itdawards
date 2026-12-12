import { useEffect, useState } from 'react'

export type TimeLeft = {
  days: number
  hours: number
  minutes: number
  seconds: number
  isOver: boolean
}

function calculate(remaining: number): TimeLeft {
  const seconds = Math.ceil(Math.max(0, remaining) / 1000)

  return {
    days: Math.floor(seconds / 86_400),
    hours: Math.floor(seconds / 3_600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
    isOver: seconds === 0,
  }
}

export function useCountdown(target: string): TimeLeft {
  const timestamp = Date.parse(target) || 0
  const [timeLeft, setTimeLeft] = useState(() => calculate(timestamp - Date.now()))

  useEffect(() => {
    let timeout: number | undefined

    function update() {
      const remaining = timestamp - Date.now()
      setTimeLeft(calculate(remaining))

      if (remaining > 0) {
        timeout = window.setTimeout(update, remaining % 1000 || 1000)
      }
    }

    update()
    return () => window.clearTimeout(timeout)
  }, [timestamp])

  return timeLeft
}
