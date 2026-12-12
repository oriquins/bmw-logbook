import { connectDB } from '../../utils/db'
import { TripModel } from '../../models/Trip'
import { parseLocation } from '../../utils/trip-gaps'
import { checkNoOverlap, checkOdometerOrder, checkTimeOrder, parseDate, TripValidationError } from '../../utils/trip-changes'

export default defineEventHandler(async (event) => {
  try {
    await connectDB()

    const body = await readBody(event) as {
      vin: string
      startTime: string
      endTime?: string
      startAddress?: string
      endAddress?: string
      distanceKm?: number
      purpose?: string
      businessDestination?: string
      businessContact?: string
      notes?: string
      driver?: string
      startOdometer?: number
      endOdometer?: number
      startLocation?: { lat: number; lng: number } | null
      endLocation?: { lat: number; lng: number } | null
    }

    if (!body?.vin) throw createError({ statusCode: 400, message: 'VIN is required' })
    if (!body?.startTime) throw createError({ statusCode: 400, message: 'startTime is required' })

    const vin = body.vin.toUpperCase()
    const startTime = parseDate(body.startTime, 'Departure time')!
    const endTime = parseDate(body.endTime, 'Arrival time')
    const startOdometer = body.startOdometer || null
    const endOdometer = body.endOdometer || null

    // Plausibilität: Ende nach Start, keine Überschneidung mit anderen Fahrten
    checkTimeOrder(startTime, endTime)
    checkOdometerOrder(startOdometer, endOdometer)
    await checkNoOverlap(vin, startTime, endTime)

    const trip = new TripModel({
      vin,
      startTime,
      endTime,
      startAddress: body.startAddress || '',
      endAddress: body.endAddress || '',
      // Koordinaten aus der Adress-Autovervollständigung, wichtig für die Lückenprüfung
      startLocation: parseLocation(body.startLocation),
      endLocation: parseLocation(body.endLocation),
      distanceKm: body.distanceKm || 0,
      purpose: body.purpose || 'unclassified',
      businessDestination: body.businessDestination || '',
      businessContact: body.businessContact || '',
      notes: body.notes || '',
      driver: body.driver || '',
      startOdometer,
      endOdometer,
      status: 'manual',
      waypoints: [],
    })

    await trip.save()
    return trip.toObject()
  } catch (err: any) {
    if (err instanceof TripValidationError) throw createError({ statusCode: 400, message: err.message })
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
