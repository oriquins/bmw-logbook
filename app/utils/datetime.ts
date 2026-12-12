// Hilfsfunktionen für <input type="datetime-local">

/** Date/ISO → "YYYY-MM-DDTHH:mm" in lokaler Zeit (Format des datetime-local-Feldes) */
export function toDateTimeLocal(d: Date | string | null | undefined): string {
  if (!d) return ''
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * "YYYY-MM-DDTHH:mm" → ISO-String in UTC.
 * datetime-local liefert zeitzonenlose Strings; der Browser interpretiert sie als lokale Zeit.
 */
export function fromDateTimeLocal(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** Fehlermeldung, wenn die Ankunft nicht nach der Abfahrt liegt, sonst null */
export function timeOrderError(start: string, end: string): string | null {
  if (!start || !end) return null
  return new Date(end).getTime() <= new Date(start).getTime()
    ? 'Arrival time must be after departure time'
    : null
}

export function formatDateTimeShort(d: Date | string): string {
  return new Date(d).toLocaleString('en-US', {
    weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  })
}
