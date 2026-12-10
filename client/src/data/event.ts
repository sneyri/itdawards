// Режим публичного сайта переключается только при выпуске новой сборки.
export const ceremonyMode = true

export const EVENT = {
  ceremonyAt: '2026-12-12T20:00:00+03:00',
  edition: 'VOL. 01',
  year: 2026,
}

const dateTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

export function eventDateLabel(value: string | null | undefined): string | null {
  const date = value ? new Date(value) : null
  return date && Number.isFinite(date.valueOf()) ? `${dateTime.format(date)} МСК` : null
}
