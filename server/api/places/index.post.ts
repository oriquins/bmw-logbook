import { connectDB } from '../../utils/db'
import { PlaceModel } from '../../models/Place'
import { parsePlaceInput, type PlaceInput } from '../../utils/places'

// POST /api/places – neuen Ort anlegen
export default defineEventHandler(async (event) => {
  try {
    await connectDB()
    const body = await readBody(event) as PlaceInput
    const place = await PlaceModel.create(parsePlaceInput(body))
    return place.toObject()
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
