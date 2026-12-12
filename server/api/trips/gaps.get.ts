import { connectDB } from '../../utils/db'
import { NOT_VOIDED, TripModel } from '../../models/Trip'
import { tzLocalMidnightUTC } from '../../utils/timezone'
import { findTripGaps, type GapCheckTrip } from '../../utils/trip-gaps'

// GET /api/trips/gaps?vin=...&year=...&toleranceM=...
// Liefert alle Stellen, an denen eine Fahrt nicht dort beginnt, wo die vorherige geendet hat.
export default defineEventHandler(async (event) => {
  try {
    await connectDB()

    const query = getQuery(event) as { vin?: string; year?: string; toleranceM?: string }

    // Stornierte Fahrten zählen für die Lückenprüfung nicht
    const filter: Record<string, any> = { ...NOT_VOIDED }
    if (query.vin) filter.vin = query.vin.toUpperCase()

    const tz = useRuntimeConfig().timezone as string
    let periodStart: Date | null = null
    if (query.year) {
      const year = parseInt(query.year)
      periodStart = tzLocalMidnightUTC(year, 0, 1, tz)
      filter.startTime = { $gte: periodStart, $lt: tzLocalMidnightUTC(year + 1, 0, 1, tz) }
    }

    const fields = 'vin startTime endTime startAddress endAddress startLocation endLocation startOdometer endOdometer status'
    const trips = await TripModel.find(filter).select(fields).sort({ startTime: 1 }).lean() as unknown as GapCheckTrip[]

    // Damit auch die erste Fahrt des Jahres geprüft wird: letzte Fahrt davor je Fahrzeug dazunehmen
    if (periodStart) {
      const vins = [...new Set(trips.map(t => t.vin))]
      const previous = await Promise.all(
        vins.map(vin =>
          TripModel.findOne({ vin, ...NOT_VOIDED, startTime: { $lt: periodStart } })
            .select(fields)
            .sort({ startTime: -1 })
            .lean(),
        ),
      )
      for (const p of previous) if (p) trips.unshift(p as unknown as GapCheckTrip)
    }

    const toleranceM = query.toleranceM ? parseInt(query.toleranceM) : undefined
    const gaps = findTripGaps(trips, { locationToleranceM: toleranceM })

    return { gaps, total: gaps.length }
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
