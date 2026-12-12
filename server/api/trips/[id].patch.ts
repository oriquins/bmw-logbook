import { connectDB } from '../../utils/db'
import { TripModel } from '../../models/Trip'
import { parseLocation } from '../../utils/trip-gaps'
import {
  applyTripChanges,
  checkNoOverlap,
  checkOdometerOrder,
  checkTimeOrder,
  parseDate,
  TripValidationError,
  type TripUpdates,
} from '../../utils/trip-changes'

export default defineEventHandler(async (event) => {
  try {
    await connectDB()

    const id = getRouterParam(event, 'id')
    if (!id) throw createError({ statusCode: 400, message: 'Trip ID is required' })

    const body = await readBody(event) as {
      purpose?: string
      notes?: string
      driver?: string
      startAddress?: string
      endAddress?: string
      distanceKm?: number
      startTime?: string
      endTime?: string | null
      startOdometer?: number | null
      endOdometer?: number | null
      startLocation?: { lat: number; lng: number } | null
      endLocation?: { lat: number; lng: number } | null
      businessDestination?: string
      businessContact?: string
      /** Grund für die Änderung, landet im Änderungsprotokoll */
      changeReason?: string
    }

    const trip = await TripModel.findById(id)
    if (!trip) throw createError({ statusCode: 404, message: 'Trip not found' })
    if (trip.voidedAt) throw createError({ statusCode: 400, message: 'A voided trip cannot be changed' })

    // Nur Felder übernehmen, die tatsächlich mitgeschickt wurden
    const updates: TripUpdates = {}
    if (body.purpose !== undefined) updates.purpose = body.purpose
    if (body.notes !== undefined) updates.notes = body.notes
    if (body.driver !== undefined) updates.driver = body.driver
    if (body.businessDestination !== undefined) updates.businessDestination = body.businessDestination
    if (body.businessContact !== undefined) updates.businessContact = body.businessContact
    if (body.startAddress !== undefined) updates.startAddress = body.startAddress
    if (body.endAddress !== undefined) updates.endAddress = body.endAddress
    if (body.distanceKm !== undefined) updates.distanceKm = Number(body.distanceKm) || 0
    if (body.startOdometer !== undefined) updates.startOdometer = body.startOdometer === null ? null : Number(body.startOdometer)
    if (body.endOdometer !== undefined) updates.endOdometer = body.endOdometer === null ? null : Number(body.endOdometer)
    if (body.startTime !== undefined) {
      const start = parseDate(body.startTime, 'Departure time')
      if (!start) throw new TripValidationError('Departure time is required')
      updates.startTime = start
    }
    if (body.endTime !== undefined) updates.endTime = parseDate(body.endTime, 'Arrival time')

    // Zeiten und Kilometerstände so prüfen, wie sie nach der Änderung aussehen würden
    if ('startTime' in updates || 'endTime' in updates) {
      const start = (updates.startTime ?? trip.startTime) as Date
      const end = ('endTime' in updates ? updates.endTime : trip.endTime) as Date | null
      checkTimeOrder(start, end)
      await checkNoOverlap(trip.vin, start, end, trip._id)
    }
    if ('startOdometer' in updates || 'endOdometer' in updates) {
      checkOdometerOrder(
        ('startOdometer' in updates ? updates.startOdometer : trip.startOdometer) as number | null,
        ('endOdometer' in updates ? updates.endOdometer : trip.endOdometer) as number | null,
      )
    }

    // Koordinaten mitpflegen, sonst vergleicht die Lückenprüfung mit dem alten Ort.
    // GPS-Fahrten behalten ihre echten Koordinaten, wenn nur der Adresstext korrigiert wird.
    if (body.startLocation !== undefined) {
      trip.startLocation = parseLocation(body.startLocation)
    } else if (body.startAddress !== undefined && body.startAddress !== trip.startAddress && trip.status === 'manual') {
      trip.startLocation = null
    }
    if (body.endLocation !== undefined) {
      trip.endLocation = parseLocation(body.endLocation)
    } else if (body.endAddress !== undefined && body.endAddress !== trip.endAddress && trip.status === 'manual') {
      trip.endLocation = null
    }

    applyTripChanges(trip, updates, body.changeReason ?? '')

    await trip.save()
    return trip.toObject()
  } catch (err: any) {
    if (err instanceof TripValidationError) throw createError({ statusCode: 400, message: err.message })
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
