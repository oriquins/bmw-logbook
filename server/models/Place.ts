import mongoose, { Schema, type Document } from 'mongoose'

// Gespeicherter Ort (z. B. "Zuhause", "Büro", "Kunde Müller GmbH").
// Beim Eintragen einer Fahrt füllt er Adresse, Koordinaten und optional Zweck,
// Reisezweck und Geschäftspartner vor.
export interface IPlace extends Document {
  name: string
  address: string
  location: { lat: number; lng: number } | null
  /** Vorbelegung des Fahrtzwecks; leer = nichts vorbelegen */
  purpose: '' | 'business' | 'private'
  /** Reisezweck (Business reason) */
  businessDestination: string
  /** Geschäftspartner (Business partner) */
  businessContact: string
  createdAt?: Date
  updatedAt?: Date
}

const LocationSchema = new Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false },
)

const PlaceSchema = new Schema<IPlace>(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, default: '', trim: true },
    location: { type: LocationSchema, default: null },
    purpose: { type: String, enum: ['', 'business', 'private'], default: '' },
    businessDestination: { type: String, default: '', trim: true },
    businessContact: { type: String, default: '', trim: true },
  },
  { timestamps: true },
)

PlaceSchema.index({ name: 1 })

export const PlaceModel =
  (mongoose.models.Place as mongoose.Model<IPlace>) ||
  mongoose.model<IPlace>('Place', PlaceSchema)
