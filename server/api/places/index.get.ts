import { connectDB } from '../../utils/db'
import { PlaceModel } from '../../models/Place'

// GET /api/places – alle gespeicherten Orte, alphabetisch
export default defineEventHandler(async () => {
  try {
    await connectDB()
    return await PlaceModel.find().sort({ name: 1 }).collation({ locale: 'de' }).lean()
  } catch (err: any) {
    if (err.statusCode) throw err
    throw createError({ statusCode: 500, message: err.message })
  }
})
