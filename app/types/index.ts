export interface Settings {
  _id?: string
  bmwClientId: string
  gcid: string
  accessToken: string
  accessTokenExpiry: Date | null
  refreshToken: string
  refreshTokenExpiry: Date | null
  idToken: string
  idTokenExpiry: Date | null
  mqttHost: string
  mqttPort: number
  mqttUsername: string
  mqttTopicPattern: string
  defaultDriver: string
}

export interface SettingsPublic {
  _id?: string
  bmwClientId: string
  gcid: string
  accessTokenExpiry: Date | null
  refreshTokenExpiry: Date | null
  idTokenExpiry: Date | null
  mqttHost: string
  mqttPort: number
  mqttUsername: string
  mqttTopicPattern: string
  defaultDriver: string
  hasAccessToken: boolean
  hasRefreshToken: boolean
  hasIdToken: boolean
}

export interface Vehicle {
  _id?: string
  vin: string
  licensePlate: string
  make: string
  model: string
  year: number
  color: string
  imageUrl: string
  mqttTopic: string
  isActive: boolean
  addedAt: Date
}

export interface RawEvent {
  _id?: string
  vin: string
  name: string
  timestamp: Date
  unit: string
  value: string
  receivedAt: Date
}

export type TripPurpose = 'business' | 'private' | 'unclassified'
export type TripStatus = 'in_progress' | 'completed' | 'manual'

export interface Waypoint {
  lat: number
  lng: number
  timestamp: Date
}

export interface Trip {
  _id?: string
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
  waypoints: Waypoint[]
  purpose: TripPurpose
  businessDestination: string
  businessContact: string
  notes: string
  driver: string
  status: TripStatus
  changeLog?: TripChange[]
  /** Storniert: bleibt im Export sichtbar, zählt aber nirgends mit */
  voidedAt?: Date | null
  createdAt?: Date
  updatedAt?: Date
}

// Gespeicherter Ort (Kunde, Büro, Zuhause ...)
export interface Place {
  _id?: string
  name: string
  address: string
  location: { lat: number; lng: number } | null
  /** Vorbelegung des Zwecks; leer = nichts vorbelegen */
  purpose: '' | 'business' | 'private'
  /** Reisezweck */
  businessDestination: string
  /** Geschäftspartner */
  businessContact: string
}

// Oft angefahrenes Ziel, das noch nicht als Ort gespeichert ist
export interface PlaceSuggestion {
  address: string
  count: number
  lastVisit: Date
  location: { lat: number; lng: number } | null
  purpose: string
}

// Eintrag im Änderungsprotokoll einer Fahrt
export interface TripChange {
  changedAt: Date
  field: string
  oldValue: unknown
  newValue: unknown
  reason: string
}

// Kurzform einer Fahrt für die Anzeige der Nachbarfahrten
export interface TripNeighbor {
  _id: string
  startTime: Date
  endTime: Date | null
  startAddress: string
  endAddress: string
  startLocation: { lat: number; lng: number } | null
  endLocation: { lat: number; lng: number } | null
  startOdometer: number | null
  endOdometer: number | null
  distanceKm: number
  purpose: TripPurpose
  status: TripStatus
}

export type TripGapReason = 'location' | 'address' | 'odometer' | 'missing'

export interface TripGap {
  vin: string
  previousTripId: string
  nextTripId: string
  fromAddress: string
  toAddress: string
  fromLocation: { lat: number; lng: number } | null
  toLocation: { lat: number; lng: number } | null
  gapStart: Date | null
  gapEnd: Date
  straightLineKm: number | null
  odometerGapKm: number | null
  reasons: TripGapReason[]
}

export interface TripStats {
  totalTrips: number
  totalKm: number
  businessKm: number
  privateKm: number
  avgTripKm: number
  unclassifiedTrips: number
  thisMonthKm: number
  tripsThisMonth: number
}

export interface MqttStatus {
  connected: boolean
  connecting: boolean
  error: string | null
  lastConnectedAt: Date | null
  clientId: string | null
}

export interface DeviceCodeResponse {
  device_code: string
  user_code: string
  verification_uri: string
  verification_uri_complete: string
  expires_in: number
  interval: number
}

export interface TokenResponse {
  access_token: string
  id_token: string
  refresh_token: string
  expires_in: number
  token_type: string
}

export interface BmwVehicleMapping {
  vin: string
  brand: string
  modelName: string
  year: number
  licensePlate: string
  mqttTopic?: string
}
