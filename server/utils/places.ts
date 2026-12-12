import { parseLocation } from './trip-gaps'

export interface PlaceInput {
  name?: string
  address?: string
  location?: { lat: number; lng: number } | null
  purpose?: string
  businessDestination?: string
  businessContact?: string
}

/** Prüft und bereinigt die Eingaben für einen Ort. `partial` für PATCH (nur gesendete Felder). */
export function parsePlaceInput(body: PlaceInput, partial = false): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (body.name !== undefined || !partial) {
    const name = String(body.name ?? '').trim()
    if (!name) throw createError({ statusCode: 400, message: 'Name is required' })
    out.name = name
  }
  if (body.address !== undefined || !partial) out.address = String(body.address ?? '').trim()
  if (body.location !== undefined || !partial) out.location = parseLocation(body.location)
  if (body.purpose !== undefined || !partial) {
    const purpose = body.purpose ?? ''
    if (!['', 'business', 'private'].includes(purpose)) {
      throw createError({ statusCode: 400, message: 'Purpose must be business, private or empty' })
    }
    out.purpose = purpose
  }
  if (body.businessDestination !== undefined || !partial) out.businessDestination = String(body.businessDestination ?? '').trim()
  if (body.businessContact !== undefined || !partial) out.businessContact = String(body.businessContact ?? '').trim()
  return out
}
