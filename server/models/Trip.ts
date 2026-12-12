import mongoose, { Schema, type Document } from 'mongoose'

export interface IWaypoint {
  lat: number
  lng: number
  timestamp: Date
}

// Ein Eintrag im Änderungsprotokoll. Wird nur angehängt, nie geändert oder gelöscht.
export interface ITripChange {
  changedAt: Date
  field: string
  oldValue: unknown
  newValue: unknown
  reason: string
}

export interface ITrip extends Document {
  vin: string
  startTime: Date
  endTime: Date | null
  startOdometer: number | null
  endOdometer: number | null
  distanceKm: number
  startAddress: string
  endAddress: string
  startLocation: { lat: number; lng: number } | null
  endLocation: { lat: number; lng: number } | null
  waypoints: IWaypoint[]
  purpose: 'business' | 'private' | 'unclassified'
  notes: string
  driver: string
  status: 'in_progress' | 'completed' | 'manual'
  changeLog: ITripChange[]
  createdAt?: Date
  updatedAt?: Date
}

const WaypointSchema = new Schema<IWaypoint>(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    timestamp: { type: Date, required: true },
  },
  { _id: false },
)

const LocationSchema = new Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false },
)

const TripChangeSchema = new Schema<ITripChange>(
  {
    changedAt: { type: Date, required: true },
    field: { type: String, required: true },
    oldValue: { type: Schema.Types.Mixed, default: null },
    newValue: { type: Schema.Types.Mixed, default: null },
    reason: { type: String, default: '' },
  },
  { _id: false },
)

const TripSchema = new Schema<ITrip>(
  {
    vin: { type: String, required: true, uppercase: true, trim: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, default: null },
    startOdometer: { type: Number, default: null },
    endOdometer: { type: Number, default: null },
    distanceKm: { type: Number, default: 0 },
    startAddress: { type: String, default: '' },
    endAddress: { type: String, default: '' },
    startLocation: { type: LocationSchema, default: null },
    endLocation: { type: LocationSchema, default: null },
    waypoints: { type: [WaypointSchema], default: [] },
    purpose: {
      type: String,
      enum: ['business', 'private', 'unclassified'],
      default: 'unclassified',
    },
    notes: { type: String, default: '' },
    driver: { type: String, default: '' },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'manual'],
      default: 'in_progress',
    },
    // Nachträgliche Änderungen müssen fürs Finanzamt im Fahrtenbuch selbst sichtbar sein
    changeLog: { type: [TripChangeSchema], default: [] },
  },
  { timestamps: true },
)

TripSchema.index({ vin: 1, startTime: -1 })

export const TripModel =
  (mongoose.models.Trip as mongoose.Model<ITrip>) ||
  mongoose.model<ITrip>('Trip', TripSchema)
