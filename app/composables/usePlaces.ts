import type { Place } from '~/types'

// Gespeicherte Orte, einmal geladen und von allen Adressfeldern gemeinsam genutzt
export function usePlaces() {
  const places = useState<Place[]>('places', () => [])
  const loaded = useState<boolean>('places-loaded', () => false)

  async function refresh() {
    try {
      places.value = await $fetch<Place[]>('/api/places')
      loaded.value = true
    } catch {
      // Orte sind optional – ohne sie funktioniert die Adresssuche wie bisher
    }
  }

  async function ensureLoaded() {
    if (!loaded.value) await refresh()
  }

  return { places, refresh, ensureLoaded }
}
