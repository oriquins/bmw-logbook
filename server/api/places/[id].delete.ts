import { connectDB } from '../../utils/db'
import { PlaceModel } from '../../models/Place'

// DELETE /api/places/:id – Ort entfernen (Fahrten behalten ihre Adressen, sie sind nicht verknüpft)
export default defineEventHandler(async (event) => {
  try {
    await connectDB()
    const id = getRouterParam(event, 'id')
    const result = await PlaceModel.findByIdAndDelete(id)
    if (!result) throw createError({ statusCode: 404, message: 'Place not found' })
    return { success: true, id }
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
