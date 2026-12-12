import { connectDB } from '../../utils/db'
import { TripModel } from '../../models/Trip'

// DELETE /api/trips/:id – storniert die Fahrt statt sie zu löschen.
// Ein Fahrtenbuch muss nachvollziehbar bleiben: die Fahrt verschwindet aus Liste,
// Statistik und Prüfungen, bleibt aber (gekennzeichnet) im Export sichtbar.
export default defineEventHandler(async (event) => {
  try {
    await connectDB()

    const id = getRouterParam(event, 'id')
    if (!id) throw createError({ statusCode: 400, message: 'Trip ID is required' })

    const trip = await TripModel.findById(id)
    if (!trip) throw createError({ statusCode: 404, message: 'Trip not found' })
    if (trip.status === 'in_progress') {
      throw createError({ statusCode: 400, message: 'A trip in progress cannot be voided' })
    }

    if (!trip.voidedAt) {
      trip.voidedAt = new Date()
      await trip.save()
    }

    return { success: true, id, voidedAt: trip.voidedAt }
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
