import type { Place } from '~/types'

export interface PlacePrefill {
  purpose?: 'business' | 'private'
  businessDestination?: string
  businessContact?: string
}

function hasPrefillData(p: Place | null | undefined): p is Place {
  return !!p && !!(p.purpose || p.businessDestination || p.businessContact)
}

/**
 * Welche Angaben sollen aus den gewählten Orten vorbelegt werden?
 * 1. Ziel ist ein dienstlicher Ort → Ziel (Fahrt zum Kunden)
 * 2. Start ist ein dienstlicher Ort → Start (Rückfahrt vom Kunden nach Hause ist auch dienstlich)
 * 3. sonst das Ziel, dann der Start, falls dort überhaupt etwas hinterlegt ist
 */
export function placePrefill(start: Place | null | undefined, end: Place | null | undefined): PlacePrefill | null {
  const source =
    (end?.purpose === 'business' ? end : null)
    ?? (start?.purpose === 'business' ? start : null)
    ?? (hasPrefillData(end) ? end : null)
    ?? (hasPrefillData(start) ? start : null)
  if (!source) return null

  const prefill: PlacePrefill = {}
  if (source.purpose) prefill.purpose = source.purpose
  if (source.businessDestination) prefill.businessDestination = source.businessDestination
  if (source.businessContact) prefill.businessContact = source.businessContact
  return prefill
}

/** Wert, der beim Auswählen eines Orts ins Adressfeld geschrieben wird */
export function placeAddressValue(place: Place): string {
  return place.address || place.name
}

/** Passt ein Ort zum Suchtext? (Name oder Adresse, Groß-/Kleinschreibung egal) */
export function placeMatches(place: Place, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return place.name.toLowerCase().includes(q) || place.address.toLowerCase().includes(q)
}
