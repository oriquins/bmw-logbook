import { connectDB } from '../../utils/db'
import { NOT_VOIDED, TripModel } from '../../models/Trip'
import { PlaceModel } from '../../models/Place'
import { normalizeAddress } from '../../utils/trip-gaps'

// GET /api/places/suggestions – oft angefahrene Ziele, die noch nicht als Ort gespeichert sind
export default defineEventHandler(async () => {
  try {
    await connectDB()

    const [rows, places] = await Promise.all([
      TripModel.aggregate([
        { $match: { ...NOT_VOIDED, endAddress: { $nin: ['', null] } } },
        { $sort: { startTime: -1 } },
        {
          $group: {
            _id: '$endAddress',
            count: { $sum: 1 },
            lastVisit: { $first: '$startTime' },
            // letzte bekannte Koordinate dieses Ziels
            location: { $first: '$endLocation' },
            purposes: { $push: '$purpose' },
          },
        },
        { $match: { count: { $gte: 2 } } },
        { $sort: { count: -1 } },
        { $limit: 50 },
      ]),
      PlaceModel.find().select('address').lean(),
    ])

    const saved = new Set(places.map(p => normalizeAddress(p.address || '')))

    return rows
      .filter(r => !saved.has(normalizeAddress(r._id)))
      .slice(0, 15)
      .map((r) => {
        // häufigster Zweck (ohne "unclassified") als Vorschlag
        const counts: Record<string, number> = {}
        for (const p of r.purposes as string[]) if (p !== 'unclassified') counts[p] = (counts[p] || 0) + 1
        const purpose = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
        return { address: r._id as string, count: r.count as number, lastVisit: r.lastVisit as Date, location: r.location ?? null, purpose }
      })
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
