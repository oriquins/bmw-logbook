// Prüfungen und Änderungsprotokoll für Fahrten.
// Das Finanzamt verlangt, dass nachträgliche Änderungen im Fahrtenbuch selbst
// mit ursprünglichem Wert sichtbar bleiben. Darum schreibt jede Änderung über die
// API einen Eintrag in trip.changeLog; die Einträge werden nur angehängt.

import { NOT_VOIDED, TripModel, type ITripChange } from '../models/Trip'

export const TRACKED_FIELDS = {
  startTime: 'Departure time',
  endTime: 'Arrival time',
  startAddress: 'Departure address',
  endAddress: 'Destination address',
  distanceKm: 'Distance (km)',
  startOdometer: 'Odometer start',
  endOdometer: 'Odometer end',
  purpose: 'Purpose',
  businessDestination: 'Business reason',
  businessContact: 'Business partner',
  driver: 'Driver',
  notes: 'Notes',
} as const

export type TrackedField = keyof typeof TRACKED_FIELDS
export type TripUpdates = Partial<Record<TrackedField, unknown>>

/**
 * Hatte das Feld schon einen echten Wert? Nur dann ist eine Änderung eine Korrektur,
 * die protokolliert wird. Das erstmalige Ausfüllen (z. B. Zweck einer GPS-Fahrt
 * festlegen, Notiz ergänzen) ist eine Ergänzung und kein Eintrag im Protokoll.
 */
export function hadValue(field: TrackedField, value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'string' && value.trim() === '') return false
  if (field === 'purpose' && value === 'unclassified') return false
  if (field === 'distanceKm' && Number(value) === 0) return false
  return true
}

function normalize(value: unknown): unknown {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return Math.round(value * 1000) / 1000
  return value ?? null
}

export function valuesEqual(a: unknown, b: unknown): boolean {
  return normalize(a) === normalize(b)
}

/** Vergleicht alte und neue Werte und liefert die Protokolleinträge (reine Funktion). */
export function diffTripFields(
  current: Partial<Record<TrackedField, unknown>>,
  updates: TripUpdates,
  reason: string,
  now: Date = new Date(),
): ITripChange[] {
  const entries: ITripChange[] = []
  for (const field of Object.keys(TRACKED_FIELDS) as TrackedField[]) {
    if (!(field in updates)) continue
    const oldValue = current[field] ?? null
    const newValue = updates[field] ?? null
    if (valuesEqual(oldValue, newValue)) continue
    if (!hadValue(field, oldValue)) continue
    entries.push({ changedAt: now, field, oldValue, newValue, reason: reason.trim() })
  }
  return entries
}

/** Übernimmt die Änderungen in das Mongoose-Dokument und hängt Protokolleinträge an. */
export function applyTripChanges(trip: any, updates: TripUpdates, reason = ''): ITripChange[] {
  const entries = diffTripFields(trip, updates, reason)
  for (const field of Object.keys(updates) as TrackedField[]) {
    if (!(field in TRACKED_FIELDS)) continue
    trip[field] = updates[field] ?? null
  }
  if (entries.length > 0) trip.changeLog.push(...entries)
  return entries
}

// --- Prüfungen ---

export class TripValidationError extends Error {}

/** Wandelt einen ISO-String in ein Date um; ungültige Werte führen zu einem Fehler. */
export function parseDate(value: unknown, label: string): Date | null {
  if (value === null || value === undefined || value === '') return null
  const d = new Date(value as string)
  if (Number.isNaN(d.getTime())) throw new TripValidationError(`${label} is not a valid date`)
  return d
}

export function checkTimeOrder(start: Date, end: Date | null): void {
  if (end && end.getTime() <= start.getTime()) {
    throw new TripValidationError('Arrival time must be after departure time')
  }
}

export function checkOdometerOrder(start: number | null, end: number | null): void {
  if (start != null && end != null && end < start) {
    throw new TripValidationError('Odometer at the end must not be lower than at the start')
  }
}

function formatForMessage(d: Date): string {
  const tz = (useRuntimeConfig().timezone as string) || undefined
  return d.toLocaleString('en-US', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz,
  })
}

/** Darf sich nicht mit einer anderen Fahrt desselben Fahrzeugs überschneiden. Berührende Zeiten sind erlaubt. */
export async function checkNoOverlap(vin: string, start: Date, end: Date | null, excludeId?: unknown): Promise<void> {
  const effectiveEnd = end ?? new Date(start.getTime() + 60_000)
  const filter: Record<string, any> = {
    vin,
    ...NOT_VOIDED,
    status: { $ne: 'in_progress' },
    startTime: { $lt: effectiveEnd },
    endTime: { $gt: start },
  }
  if (excludeId) filter._id = { $ne: excludeId }
  const other = await TripModel.findOne(filter).select('startTime endTime startAddress endAddress').lean()
  if (other) {
    const route = [other.startAddress, other.endAddress].filter(Boolean).join(' → ')
    throw new TripValidationError(
      `Overlaps with the trip ${formatForMessage(new Date(other.startTime))} – ${formatForMessage(new Date(other.endTime!))}${route ? ` (${route})` : ''}`,
    )
  }
}

/** Lesbarer Wert für Anzeige und Export. */
export function formatChangeValue(field: string, value: unknown, tz?: string): string {
  if (value === null || value === undefined || value === '') return '–'
  if (field === 'startTime' || field === 'endTime') {
    return new Date(value as string).toLocaleString('en-US', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz,
    })
  }
  return String(value)
}

export function describeChange(change: ITripChange, tz?: string): string {
  const label = TRACKED_FIELDS[change.field as TrackedField] ?? change.field
  const when = new Date(change.changedAt).toLocaleString('en-US', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz,
  })
  const reason = change.reason ? ` (reason: ${change.reason})` : ''
  return `${when}: ${label} "${formatChangeValue(change.field, change.oldValue, tz)}" → "${formatChangeValue(change.field, change.newValue, tz)}"${reason}`
}
