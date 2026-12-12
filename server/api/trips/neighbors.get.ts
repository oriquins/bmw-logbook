import { connectDB } from '../../utils/db'
import { NOT_VOIDED, TripModel } from '../../models/Trip'

// GET /api/trips/neighbors?vin=...&time=ISO&exclude=tripId
// Liefert die Fahrt direkt vor und direkt nach einem Zeitpunkt.
// Ohne time: die letzte Fahrt des Fahrzeugs als "previous".
export default defineEventHandler(async (event) => {
  try {
    await connectDB()

    const query = getQuery(event) as { vin?: string; time?: string; exclude?: string }
    if (!query.vin) throw createError({ statusCode: 400, message: 'VIN is required' })

    const base: Record<string, any> = { vin: query.vin.toUpperCase(), ...NOT_VOIDED }
    if (query.exclude) base._id = { $ne: query.exclude }

    const fields = 'startTime endTime startAddress endAddress startLocation endLocation startOdometer endOdometer distanceKm purpose status'

    let time: Date | null = null
    if (query.time) {
      time = new Date(query.time)
      if (Number.isNaN(time.getTime())) throw createError({ statusCode: 400, message: 'Invalid time' })
    }

    const [previous, next] = await Promise.all([
      TripModel.findOne(time ? { ...base, startTime: { $lt: time } } : base)
        .select(fields).sort({ startTime: -1 }).lean(),
      time
        ? TripModel.findOne({ ...base, startTime: { $gt: time } }).select(fields).sort({ startTime: 1 }).lean()
        : Promise.resolve(null),
    ])

    return { previous, next }
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
