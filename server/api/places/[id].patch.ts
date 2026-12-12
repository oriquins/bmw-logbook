import { connectDB } from '../../utils/db'
import { PlaceModel } from '../../models/Place'
import { parsePlaceInput, type PlaceInput } from '../../utils/places'

// PATCH /api/places/:id – Ort ändern (bereits eingetragene Fahrten bleiben unverändert)
export default defineEventHandler(async (event) => {
  try {
    await connectDB()
    const id = getRouterParam(event, 'id')
    const body = await readBody(event) as PlaceInput
    const place = await PlaceModel.findByIdAndUpdate(id, parsePlaceInput(body, true), { new: true, runValidators: true }).lean()
    if (!place) throw createError({ statusCode: 404, message: 'Place not found' })
    return place
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
