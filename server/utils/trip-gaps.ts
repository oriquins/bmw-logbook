// Prüft, ob jede Fahrt dort beginnt, wo die vorherige Fahrt desselben Fahrzeugs geendet hat.
// Beispiel: A → B, danach C → D  ⇒  Lücke B → C.

export interface LatLng {
  lat: number
  lng: number
}

export interface GapCheckTrip {
  _id: any
  vin: string
  startTime: Date
  endTime: Date | null
  startAddress: string
  endAddress: string
  startLocation: LatLng | null
  endLocation: LatLng | null
  startOdometer: number | null
  endOdometer: number | null
  status: string
}

export type GapReason = 'location' | 'address' | 'odometer' | 'missing'

export interface TripGap {
  vin: string
  previousTripId: string
  nextTripId: string
  /** Zielort der vorherigen Fahrt = Start der fehlenden Fahrt */
  fromAddress: string
  /** Startort der nächsten Fahrt = Ziel der fehlenden Fahrt */
  toAddress: string
  fromLocation: LatLng | null
  toLocation: LatLng | null
  /** Ende der vorherigen Fahrt (frühester Start der fehlenden Fahrt) */
  gapStart: Date | null
  /** Beginn der nächsten Fahrt (spätestes Ende der fehlenden Fahrt) */
  gapEnd: Date
  /** Luftlinie zwischen den beiden Orten, falls Koordinaten vorhanden */
  straightLineKm: number | null
  /** Differenz der Kilometerstände, falls beide vorhanden */
  odometerGapKm: number | null
  reasons: GapReason[]
}

export interface GapCheckOptions {
  /** Max. Abstand in Metern, ab dem zwei Koordinaten als unterschiedliche Orte gelten */
  locationToleranceM?: number
  /** Max. Differenz der Kilometerstände, die noch als Rundungsfehler gilt */
  odometerToleranceKm?: number
}

const DEFAULT_LOCATION_TOLERANCE_M = 300
const DEFAULT_ODOMETER_TOLERANCE_KM = 1

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Macht Adressen vergleichbar: Groß-/Kleinschreibung, ß/ss, "Str." vs. "Straße", Satzzeichen. */
export function normalizeAddress(address: string): string {
  return address
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/str\b\.?/g, 'strasse')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function sameAddress(a: string, b: string): boolean {
  const na = normalizeAddress(a)
  const nb = normalizeAddress(b)
  if (!na || !nb) return false
  if (na === nb) return true
  // "Musterstraße 12" soll zu "Musterstraße 12, 12345 Stadt" passen
  const [shorter, longer] = na.length <= nb.length ? [na, nb] : [nb, na]
  // (nur an Wortgrenzen, damit "… 12" nicht zu "… 120" passt)
  return shorter.length >= 5 && longer.startsWith(shorter + ' ')
}

function hasLocation(l: LatLng | null | undefined): l is LatLng {
  return !!l && typeof l.lat === 'number' && typeof l.lng === 'number'
}

/** Vergleicht zwei direkt aufeinanderfolgende Fahrten. Gibt null zurück, wenn alles passt. */
export function checkConsecutiveTrips(
  prev: GapCheckTrip,
  next: GapCheckTrip,
  options: GapCheckOptions = {},
): TripGap | null {
  const toleranceM = options.locationToleranceM ?? DEFAULT_LOCATION_TOLERANCE_M
  const odoToleranceKm = options.odometerToleranceKm ?? DEFAULT_ODOMETER_TOLERANCE_KM
  const reasons: GapReason[] = []

  const bothHaveLocation = hasLocation(prev.endLocation) && hasLocation(next.startLocation)
  // Luftlinie nur noch als Zusatzinfo für die Anzeige
  const straightLineKm: number | null = bothHaveLocation
    ? haversineKm(prev.endLocation!, next.startLocation!)
    : null

  if (prev.endAddress && next.startAddress) {
    // Maßgeblich ist der Adresstext, so wie er im Fahrtenbuch steht
    if (!sameAddress(prev.endAddress, next.startAddress)) reasons.push('address')
  } else if (bothHaveLocation) {
    // Fallback, wenn eine Adresse fehlt (z. B. Geocoding noch nicht fertig)
    if (straightLineKm! * 1000 > toleranceM) reasons.push('location')
  } else {
    // Zielort oder Startort fehlt komplett → nicht prüfbar, trotzdem melden
    reasons.push('missing')
  }

  // Kilometerstand erkennt auch Rundfahrten, die am selben Ort enden (B → C → B fehlt)
  let odometerGapKm: number | null = null
  if (prev.endOdometer != null && next.startOdometer != null) {
    odometerGapKm = Math.round((next.startOdometer - prev.endOdometer) * 10) / 10
    if (odometerGapKm > odoToleranceKm) reasons.push('odometer')
  }

  if (reasons.length === 0) return null

  return {
    vin: next.vin,
    previousTripId: String(prev._id),
    nextTripId: String(next._id),
    fromAddress: prev.endAddress,
    toAddress: next.startAddress,
    fromLocation: hasLocation(prev.endLocation) ? prev.endLocation : null,
    toLocation: hasLocation(next.startLocation) ? next.startLocation : null,
    gapStart: prev.endTime,
    gapEnd: next.startTime,
    straightLineKm: straightLineKm === null ? null : Math.round(straightLineKm * 10) / 10,
    odometerGapKm,
    reasons,
  }
}

/** Sucht Lücken in einer Liste von Fahrten (beliebige Fahrzeuge, beliebige Reihenfolge). */
export function findTripGaps(trips: GapCheckTrip[], options: GapCheckOptions = {}): TripGap[] {
  const byVin = new Map<string, GapCheckTrip[]>()
  for (const trip of trips) {
    const list = byVin.get(trip.vin) ?? []
    list.push(trip)
    byVin.set(trip.vin, list)
  }

  const gaps: TripGap[] = []
  for (const list of byVin.values()) {
    list.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1]!
      const next = list[i]!
      // Eine laufende Fahrt hat noch kein Ziel und kann nicht "vorherige" Fahrt sein
      if (prev.status === 'in_progress') continue
      const gap = checkConsecutiveTrips(prev, next, options)
      if (gap) gaps.push(gap)
    }
  }

  return gaps.sort((a, b) => new Date(b.gapEnd).getTime() - new Date(a.gapEnd).getTime())
}

/** Prüft eine vom Client gesendete Koordinate; ungültige Werte werden zu null. */
export function parseLocation(value: unknown): LatLng | null {
  if (!value || typeof value !== 'object') return null
  const { lat, lng } = value as Record<string, unknown>
  const la = Number(lat)
  const ln = Number(lng)
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null
  if (Math.abs(la) > 90 || Math.abs(ln) > 180) return null
  return { lat: la, lng: ln }
}
