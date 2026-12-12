<template>
  <div class="space-y-6">
    <!-- Back -->
    <UButton to="/trips" variant="ghost" icon="i-heroicons-arrow-left" size="sm">
      Back to trips
    </UButton>

    <div v-if="pending" class="space-y-4">
      <USkeleton class="h-[450px] rounded-xl" />
      <USkeleton class="h-48 rounded-xl" />
    </div>

    <template v-else-if="data?.trip">
      <!-- Full-width map -->
      <UCard :ui="{ body: 'p-0' }">
        <template #header>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <h2 class="font-semibold text-gray-900 dark:text-white">Route</h2>
              <UBadge :color="statusColor" size="sm">{{ statusLabel }}</UBadge>
              <UBadge :color="purposeColor" size="sm">{{ purposeLabel }}</UBadge>
            </div>
            <div class="text-sm text-gray-500 dark:text-gray-400">
              {{ formatDate(data.trip.startTime) }}
              · {{ (data.trip.distanceKm || 0).toFixed(1) }} km
            </div>
          </div>
        </template>
        <ClientOnly>
          <TripMap
            :waypoints="mapWaypoints"
            :start-location="mapStartLocation"
            :end-location="mapEndLocation"
            :start-address="data.trip.startAddress"
            :end-address="data.trip.endAddress"
            height="450px"
          />
          <template #fallback>
            <div class="h-[450px] bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
              <p class="text-gray-500">Loading map...</p>
            </div>
          </template>
        </ClientOnly>
      </UCard>

      <!-- Details + Edit form side by side -->
      <div class="grid lg:grid-cols-2 gap-6">
        <!-- Trip details -->
        <UCard>
          <template #header>
            <h3 class="font-semibold text-gray-900 dark:text-white">Trip details</h3>
          </template>

          <dl class="space-y-3 text-sm">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <dt class="text-gray-500 dark:text-gray-400">Departure</dt>
                <dd class="font-medium">{{ formatTime(data.trip.startTime) }}</dd>
              </div>
              <div>
                <dt class="text-gray-500 dark:text-gray-400">Arrival</dt>
                <dd class="font-medium">{{ data.trip.endTime ? formatTime(data.trip.endTime) : '–' }}</dd>
              </div>
            </div>
            <div>
              <dt class="text-gray-500 dark:text-gray-400">From</dt>
              <dd class="font-medium">{{ data.trip.startAddress || '–' }}</dd>
            </div>
            <div>
              <dt class="text-gray-500 dark:text-gray-400">To</dt>
              <dd class="font-medium">{{ data.trip.endAddress || '–' }}</dd>
            </div>
            <div>
              <dt class="text-gray-500 dark:text-gray-400">Distance</dt>
              <dd class="font-medium">{{ (data.trip.distanceKm || 0).toFixed(1) }} km</dd>
            </div>
            <div v-if="data.trip.startOdometer !== null || data.trip.endOdometer !== null" class="grid grid-cols-2 gap-3">
              <div>
                <dt class="text-gray-500 dark:text-gray-400">Odometer start</dt>
                <dd class="font-medium">{{ data.trip.startOdometer ?? '–' }} km</dd>
              </div>
              <div>
                <dt class="text-gray-500 dark:text-gray-400">Odometer end</dt>
                <dd class="font-medium">{{ data.trip.endOdometer ?? '–' }} km</dd>
              </div>
            </div>
            <div>
              <dt class="text-gray-500 dark:text-gray-400 font-mono text-xs">VIN</dt>
              <dd class="font-mono text-xs text-gray-600 dark:text-gray-400">{{ data.trip.vin }}</dd>
            </div>
          </dl>
        </UCard>

        <!-- Edit form -->
        <UCard>
          <template #header>
            <h3 class="font-semibold text-gray-900 dark:text-white">Edit trip</h3>
          </template>

          <UAlert
            v-if="isVoided"
            icon="i-heroicons-no-symbol"
            color="neutral"
            variant="subtle"
            :title="`Voided on ${formatDateTime(data.trip.voidedAt!)}`"
            description="This trip no longer counts anywhere and cannot be changed. It stays visible (struck through) in the export."
            class="mb-4"
          />

          <form class="space-y-4" @submit.prevent="saveTrip">
           <fieldset :disabled="isVoided" class="space-y-4">
            <UFormField label="Purpose" class="w-full">
              <USelectMenu v-model="editForm.purpose" :items="purposeOptions" value-key="value" class="w-full" />
            </UFormField>

            <!-- Pflichtangaben für Dienstfahrten -->
            <div v-if="editForm.purpose === 'business'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <UFormField label="Business reason" class="w-full">
                <UInput v-model="editForm.businessDestination" placeholder="e.g. customer meeting" class="w-full" />
              </UFormField>
              <UFormField label="Business partner" class="w-full">
                <UInput v-model="editForm.businessContact" placeholder="e.g. Müller GmbH" class="w-full" />
              </UFormField>
            </div>


            <UFormField label="Driver" class="w-full">
              <UInput v-model="editForm.driver" placeholder="Driver name" class="w-full" />
            </UFormField>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <UFormField label="Departure time" class="w-full">
                <UInput v-model="editForm.startTime" type="datetime-local" class="w-full" />
              </UFormField>
              <UFormField label="Arrival time" :error="timeError ?? undefined" class="w-full">
                <UInput v-model="editForm.endTime" type="datetime-local" class="w-full" />
              </UFormField>
            </div>

            <TripNeighbors
              :vin="data.trip.vin"
              :start-time="editForm.startTime"
              :end-time="editForm.endTime"
              :exclude-id="id"
              @use-previous="usePreviousAsStart"
            />

            <UFormField label="Departure address" class="w-full">
              <AddressAutocomplete
                v-model="editForm.startAddress"
                placeholder="Departure address"
                @select="(s) => (locationPicks.start = { label: s.shortName, lat: s.lat, lng: s.lng })"
                @place="(p) => onPlacePicked('start', p)"
              />
            </UFormField>

            <div class="flex justify-center -my-2">
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                icon="i-heroicons-arrows-up-down"
                title="Swap departure and destination"
                @click="swapAddresses"
              >
                Swap
              </UButton>
            </div>

            <UFormField label="Destination address" class="w-full">
              <AddressAutocomplete
                v-model="editForm.endAddress"
                placeholder="Destination address"
                @select="(s) => (locationPicks.end = { label: s.shortName, lat: s.lat, lng: s.lng })"
                @place="(p) => onPlacePicked('end', p)"
              />
              <UButton
                v-if="editForm.endAddress && !isVoided"
                type="button"
                size="xs"
                variant="link"
                icon="i-heroicons-bookmark"
                class="px-0 mt-1"
                @click="openSavePlace"
              >
                Save destination as place
              </UButton>
            </UFormField>

            <UFormField label="Distance (km)" class="w-full">
              <div class="flex gap-2">
                <UInput v-model="editForm.distanceKm" type="number" step="0.1" class="w-full" />
                <UButton
                  type="button"
                  variant="outline"
                  size="sm"
                  icon="i-heroicons-calculator"
                  :loading="calculatingDistance"
                  :disabled="!editForm.startAddress || !editForm.endAddress"
                  title="Calculate distance from addresses"
                  @click="calculateDistance"
                />
              </div>
              <!-- Straßendistanz entlang der GPS-Spur nur vorschlagen, nicht still übernehmen -->
              <div
                v-if="roadDistanceKm !== null && Math.abs(roadDistanceKm - (parseFloat(editForm.distanceKm) || 0)) >= 0.1"
                class="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400"
              >
                Road distance along the GPS track: {{ roadDistanceKm.toFixed(1) }} km
                <UButton type="button" size="xs" variant="link" class="p-0" @click="editForm.distanceKm = String(roadDistanceKm)">
                  Use
                </UButton>
              </div>
            </UFormField>

            <UFormField label="Notes" class="w-full">
              <UTextarea v-model="editForm.notes" :rows="3" placeholder="Optional notes..." class="w-full" />
            </UFormField>

            <p v-if="logsChanges" class="text-xs text-gray-500 dark:text-gray-400">
              Changes to already recorded values are logged with old and new value and shown in the export.
            </p>

           </fieldset>

            <div v-if="!isVoided" class="flex justify-between items-center pt-2">
              <UButton
                v-if="data.trip.status !== 'in_progress'"
                color="error"
                variant="ghost"
                size="sm"
                icon="i-heroicons-no-symbol"
                @click="confirmDelete"
              >
                Void
              </UButton>
              <span v-else />
              <UButton type="submit" :loading="saving" :disabled="!canSave">
                Save
              </UButton>
            </div>
          </form>
        </UCard>
      </div>

      <!-- Herkunft und Änderungsprotokoll -->
      <UCard>
        <template #header>
          <h3 class="font-semibold text-gray-900 dark:text-white">Record history</h3>
        </template>
        <div class="space-y-2 text-sm">
          <p class="text-gray-600 dark:text-gray-400">
            {{ recordedLabel }}
          </p>
          <p v-if="!changeLog.length" class="text-gray-500 dark:text-gray-400">
            No changes to recorded values.
          </p>
          <ul v-else class="divide-y divide-gray-100 dark:divide-gray-800">
            <li v-for="(change, i) in changeLog" :key="i" class="py-2">
              <div class="text-xs text-gray-500 dark:text-gray-400">{{ formatDateTime(change.changedAt) }}</div>
              <div>
                <span class="font-medium">{{ fieldLabels[change.field] || change.field }}:</span>
                <span class="line-through text-gray-500"> {{ formatChangeValue(change.field, change.oldValue) }}</span>
                → {{ formatChangeValue(change.field, change.newValue) }}
              </div>
              <div v-if="change.reason" class="text-xs text-gray-500 dark:text-gray-400">Reason: {{ change.reason }}</div>
            </li>
          </ul>
        </div>
      </UCard>

      <!-- Event timeline (collapsed by default) -->
      <UCard v-if="data.rawEvents && data.rawEvents.length > 0">
        <template #header>
          <button class="flex items-center justify-between w-full" @click="showEvents = !showEvents">
            <h3 class="font-semibold text-gray-900 dark:text-white">Event timeline</h3>
            <div class="flex items-center gap-2">
              <UBadge color="neutral" size="sm">{{ data.rawEvents.length }} events</UBadge>
              <UIcon :name="showEvents ? 'i-heroicons-chevron-up' : 'i-heroicons-chevron-down'" class="h-4 w-4 text-gray-400" />
            </div>
          </button>
        </template>

        <div v-if="showEvents" class="space-y-1 max-h-64 overflow-y-auto">
          <div
            v-for="event in data.rawEvents"
            :key="String(event._id)"
            class="flex items-start gap-3 text-xs py-1 border-b border-gray-100 dark:border-gray-800 last:border-0"
          >
            <span class="text-gray-400 dark:text-gray-500 whitespace-nowrap font-mono">
              {{ formatTime(event.timestamp) }}
            </span>
            <span class="text-gray-600 dark:text-gray-400 font-mono truncate flex-1">
              {{ event.name }}
            </span>
            <span class="text-gray-900 dark:text-white font-medium whitespace-nowrap">
              {{ event.value }}{{ event.unit ? ` ${event.unit}` : '' }}
            </span>
          </div>
        </div>
      </UCard>
    </template>

    <div v-else class="text-center py-16">
      <p class="text-gray-500">Trip not found</p>
    </div>

    <!-- Delete confirmation -->
    <UModal v-model:open="showDeleteModal" scrollable>
      <template #content>
        <UCard>
          <template #header>
            <h3 class="font-semibold text-red-600">Void trip?</h3>
          </template>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            The trip disappears from the trip list, statistics and checks, but stays visible (struck through) in the export,
            so the logbook remains traceable. This cannot be undone.
          </p>
          <template #footer>
            <div class="flex justify-end gap-3">
              <UButton variant="ghost" @click="showDeleteModal = false">Cancel</UButton>
              <UButton color="error" :loading="deleting" @click="deleteTrip">Void</UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>

    <!-- Ziel als Ort speichern -->
    <PlaceFormModal v-model:open="showPlaceForm" :initial="placeFormInitial" @saved="onPlaceSaved" />
  </div>
</template>

<script setup lang="ts">
import type { Place, Trip, TripChange, TripNeighbor } from '~/types'
import { placeAddressValue, placePrefill } from '~/utils/places'
import { fromDateTimeLocal, timeOrderError, toDateTimeLocal } from '~/utils/datetime'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = route.params.id as string

const { data, pending, refresh } = await useFetch<{ trip: Trip; rawEvents: any[] }>(`/api/trips/${id}`)

const showEvents = ref(false)

// Road-snapped route from OSRM (calculated through GPS waypoints)
const routeWaypoints = ref<{ lat: number; lng: number }[]>([])

// Prefer OSRM road route, fall back to raw GPS waypoints so map never shows dashed line
const mapWaypoints = computed(() =>
  routeWaypoints.value.length > 1
    ? routeWaypoints.value
    : (data.value?.trip?.waypoints ?? []),
)
const mapStartLocation = computed(() => data.value?.trip?.startLocation ?? null)
const mapEndLocation = computed(() => data.value?.trip?.endLocation ?? null)

async function fetchRouteForMap() {
  const trip = data.value?.trip
  if (!trip?._id) return
  try {
    const res = await $fetch<{ distanceKm: number; waypoints: { lat: number; lng: number }[] }>(`/api/trips/${trip._id}/route`)
    routeWaypoints.value = res.waypoints
    // Straßendistanz nur als Vorschlag anzeigen. Früher wurde sie still ins Formular übernommen,
    // dann hätte jedes Speichern eine (protokollierte) Distanzänderung erzeugt.
    roadDistanceKm.value = res.distanceKm && res.distanceKm > 0 ? res.distanceKm : null
  } catch { /* OSRM unavailable — mapWaypoints falls back to raw GPS points */ }
}

watch(() => data.value?.trip, (trip) => {
  if (trip) fetchRouteForMap()
}, { immediate: true })

const purposeOptions = [
  { label: 'Unclassified', value: 'unclassified' },
  { label: 'Business', value: 'business' },
  { label: 'Private', value: 'private' },
]

const roadDistanceKm = ref<number | null>(null)

const editForm = reactive({
  purpose: data.value?.trip?.purpose || 'unclassified',

  driver: data.value?.trip?.driver || '',
  startTime: toDateTimeLocal(data.value?.trip?.startTime),
  endTime: toDateTimeLocal(data.value?.trip?.endTime),
  startAddress: data.value?.trip?.startAddress || '',
  endAddress: data.value?.trip?.endAddress || '',
  distanceKm: String(data.value?.trip?.distanceKm || 0),
  notes: data.value?.trip?.notes || '',
  businessDestination: data.value?.trip?.businessDestination || '',
  businessContact: data.value?.trip?.businessContact || '',
})

// Aus den Adressvorschlägen gewählte Orte (inkl. Koordinaten und ggf. gespeichertem Ort)
interface LocationPick {
  label: string
  lat?: number
  lng?: number
  place?: Place
}
const locationPicks = reactive<{ start: LocationPick | null; end: LocationPick | null }>({ start: null, end: null })

/** Koordinate eines Picks, nur solange der Adresstext noch dazu passt */
function pickLocation(pick: LocationPick | null, address: string) {
  return pick && pick.label === address && pick.lat != null && pick.lng != null
    ? { lat: pick.lat, lng: pick.lng }
    : null
}

const isVoided = computed(() => !!data.value?.trip?.voidedAt)

watch(() => data.value?.trip, (trip) => {
  if (trip) {
    locationPicks.start = null
    locationPicks.end = null
    editForm.purpose = trip.purpose

    editForm.driver = trip.driver || ''
    editForm.startTime = toDateTimeLocal(trip.startTime)
    editForm.endTime = toDateTimeLocal(trip.endTime)
    editForm.startAddress = trip.startAddress || ''
    editForm.endAddress = trip.endAddress || ''
    editForm.distanceKm = String(trip.distanceKm || 0)
    editForm.notes = trip.notes || ''
    editForm.businessDestination = trip.businessDestination || ''
    editForm.businessContact = trip.businessContact || ''
  }
})

// --- Änderungserkennung (gleiche Regel wie server/utils/trip-changes.ts) ---
type EditableField = 'purpose' | 'driver' | 'startTime' | 'endTime' | 'startAddress' | 'endAddress' | 'distanceKm' | 'notes'
  | 'businessDestination' | 'businessContact'

// Werte im Format, wie sie an die API gehen
const formValues = computed<Record<EditableField, unknown>>(() => ({
  purpose: editForm.purpose,
  driver: editForm.driver.trim(),
  startTime: fromDateTimeLocal(editForm.startTime),
  endTime: fromDateTimeLocal(editForm.endTime),
  startAddress: editForm.startAddress.trim(),
  endAddress: editForm.endAddress.trim(),
  distanceKm: parseFloat(editForm.distanceKm) || 0,
  notes: editForm.notes.trim(),
  // Geschäftsangaben nur bei Dienstfahrten (sonst geleert)
  businessDestination: editForm.purpose === 'business' ? editForm.businessDestination.trim() : '',
  businessContact: editForm.purpose === 'business' ? editForm.businessContact.trim() : '',
}))

const originalValues = computed<Record<EditableField, unknown>>(() => {
  const t = data.value?.trip
  return {
    purpose: t?.purpose ?? 'unclassified',
    driver: (t?.driver ?? '').trim(),
    // über das Formularformat normalisieren (Minutengenauigkeit wie im Eingabefeld)
    startTime: fromDateTimeLocal(toDateTimeLocal(t?.startTime)),
    endTime: fromDateTimeLocal(toDateTimeLocal(t?.endTime)),
    startAddress: (t?.startAddress ?? '').trim(),
    endAddress: (t?.endAddress ?? '').trim(),
    distanceKm: t?.distanceKm ?? 0,
    notes: (t?.notes ?? '').trim(),
    businessDestination: (t?.businessDestination ?? '').trim(),
    businessContact: (t?.businessContact ?? '').trim(),
  }
})

const changedFields = computed(() =>
  (Object.keys(formValues.value) as EditableField[]).filter(
    f => formValues.value[f] !== originalValues.value[f],
  ),
)

function hadValue(field: string, value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  if (field === 'purpose' && value === 'unclassified') return false
  if (field === 'distanceKm' && Number(value) === 0) return false
  return true
}

// Wird ein bereits erfasster Wert korrigiert? Dann entsteht ein Protokolleintrag (Hinweis im Formular)
const logsChanges = computed(() =>
  changedFields.value.some(f => hadValue(f, originalValues.value[f])),
)

const timeError = computed(() => {
  if (!editForm.startTime) return 'Departure time is required'
  return timeOrderError(editForm.startTime, editForm.endTime)
})

const canSave = computed(() => !timeError.value)

function usePreviousAsStart(prev: TripNeighbor) {
  editForm.startAddress = prev.endAddress
  locationPicks.start = prev.endLocation ? { label: prev.endAddress, ...prev.endLocation } : null
}

function swapAddresses() {
  const t = data.value?.trip
  // Gespeicherte Koordinaten mitnehmen, solange der Adresstext noch zum gespeicherten Ort passt
  const start = locationPicks.start
    ?? (t?.startLocation && editForm.startAddress === t.startAddress ? { label: editForm.startAddress, ...t.startLocation } : null)
  const end = locationPicks.end
    ?? (t?.endLocation && editForm.endAddress === t.endAddress ? { label: editForm.endAddress, ...t.endLocation } : null)
  ;[editForm.startAddress, editForm.endAddress] = [editForm.endAddress, editForm.startAddress]
  locationPicks.start = end
  locationPicks.end = start
  applyPlacePrefill()
}

// --- Gespeicherte Orte ---
function placeFor(pick: LocationPick | null, address: string): Place | null {
  return pick && pick.label === address ? pick.place ?? null : null
}

function onPlacePicked(which: 'start' | 'end', place: Place) {
  locationPicks[which] = { label: placeAddressValue(place), ...(place.location ?? {}), place }
  applyPlacePrefill()
}

function applyPlacePrefill() {
  const prefill = placePrefill(
    placeFor(locationPicks.start, editForm.startAddress),
    placeFor(locationPicks.end, editForm.endAddress),
  )
  if (!prefill) return
  if (prefill.purpose) editForm.purpose = prefill.purpose
  if (prefill.businessDestination !== undefined) editForm.businessDestination = prefill.businessDestination
  if (prefill.businessContact !== undefined) editForm.businessContact = prefill.businessContact
}

const showPlaceForm = ref(false)
const placeFormInitial = ref<Partial<Place> | null>(null)

function openSavePlace() {
  const t = data.value?.trip
  const location = pickLocation(locationPicks.end, editForm.endAddress)
    ?? (t?.endLocation && editForm.endAddress === t.endAddress ? t.endLocation : null)
  placeFormInitial.value = {
    name: '',
    address: editForm.endAddress,
    location,
    purpose: editForm.purpose === 'business' || editForm.purpose === 'private' ? editForm.purpose : '',
    businessDestination: editForm.purpose === 'business' ? editForm.businessDestination : '',
    businessContact: editForm.purpose === 'business' ? editForm.businessContact : '',
  }
  showPlaceForm.value = true
}

function onPlaceSaved(place: Place) {
  editForm.endAddress = placeAddressValue(place)
  locationPicks.end = { label: editForm.endAddress, ...(place.location ?? {}), place }
}

// --- Änderungsprotokoll anzeigen ---
const fieldLabels: Record<string, string> = {
  startTime: 'Departure time',
  endTime: 'Arrival time',
  startAddress: 'Departure address',
  endAddress: 'Destination address',
  distanceKm: 'Distance (km)',
  startOdometer: 'Odometer start',
  endOdometer: 'Odometer end',
  purpose: 'Purpose',
  businessDestination: 'Business reason',
  businessContact: 'Business partner',
  driver: 'Driver',
  notes: 'Notes',
}

const changeLog = computed<TripChange[]>(() => [...(data.value?.trip?.changeLog ?? [])].reverse())

function formatDateTime(d: Date | string): string {
  return new Date(d).toLocaleString('en-US', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

function formatChangeValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '–'
  if (field === 'startTime' || field === 'endTime') return formatDateTime(value as string)
  return String(value)
}

const recordedLabel = computed(() => {
  const t = data.value?.trip
  if (!t) return ''
  const origin = t.status !== 'manual'
    ? 'Recorded automatically (GPS).'
    : t.createdAt ? `Added manually on ${formatDateTime(t.createdAt)}.` : 'Added manually.'
  return t.voidedAt ? `${origin} Voided on ${formatDateTime(t.voidedAt)}.` : origin
})

const purposeColor = computed((): any => {
  const map: Record<string, string> = { business: 'blue', private: 'purple', unclassified: 'red' }
  return map[editForm.purpose] || 'gray'
})

const purposeLabel = computed(() => {
  const map: Record<string, string> = { business: 'Business', private: 'Private', unclassified: 'Unclassified' }
  return map[editForm.purpose] || editForm.purpose
})

const statusColor = computed((): any => {
  const s = data.value?.trip?.status
  if (s === 'in_progress') return 'yellow'
  if (s === 'manual') return 'gray'
  return 'green'
})

const statusLabel = computed(() => {
  const s = data.value?.trip?.status
  if (s === 'in_progress') return 'Active'
  if (s === 'manual') return 'Manual'
  return 'Completed'
})

function formatDate(d: Date | string): string {
  return new Date(d).toLocaleDateString('en-US', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

function formatTime(d: Date | string): string {
  return new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
}

const calculatingDistance = ref(false)

async function calculateDistance() {
  if (!editForm.startAddress || !editForm.endAddress) return
  calculatingDistance.value = true
  try {
    const [from, to] = await Promise.all([
      $fetch<{ found: boolean; lat: number | null; lng: number | null }>(`/api/geocode?q=${encodeURIComponent(editForm.startAddress)}`),
      $fetch<{ found: boolean; lat: number | null; lng: number | null }>(`/api/geocode?q=${encodeURIComponent(editForm.endAddress)}`),
    ])
    if (from.found && to.found && from.lat && from.lng && to.lat && to.lng) {
      const route = await $fetch<{ distanceKm: number; waypoints: { lat: number; lng: number }[] }>(
        `/api/route?fromLat=${from.lat}&fromLng=${from.lng}&toLat=${to.lat}&toLng=${to.lng}`,
      )
      editForm.distanceKm = String(route.distanceKm)
    } else {
      toast.add({ title: 'Could not geocode one or both addresses', color: 'warning' })
    }
  } catch {
    toast.add({ title: 'Distance calculation failed', color: 'error' })
  } finally {
    calculatingDistance.value = false
  }
}

const saving = ref(false)
async function saveTrip() {
  if (!canSave.value) return
  saving.value = true
  try {
    // Nur tatsächlich geänderte Felder senden, damit das Protokoll nichts Falsches aufzeichnet
    const changes: Record<string, unknown> = {}
    for (const f of changedFields.value) changes[f] = formValues.value[f]

    await $fetch(`/api/trips/${id}`, {
      method: 'PATCH' as any,
      body: {
        ...changes,
        // Nur mitschicken, wenn ein Vorschlag gewählt und danach nicht mehr von Hand geändert wurde
        ...(pickLocation(locationPicks.start, editForm.startAddress)
          ? { startLocation: pickLocation(locationPicks.start, editForm.startAddress) }
          : {}),
        ...(pickLocation(locationPicks.end, editForm.endAddress)
          ? { endLocation: pickLocation(locationPicks.end, editForm.endAddress) }
          : {}),
      },
    })
    toast.add({ title: 'Saved', icon: 'i-heroicons-check', color: 'success' })
    // Neu laden, damit Änderungsverlauf und Vergleichswerte aktuell sind
    await refresh()
  } catch (err: any) {
    toast.add({ title: 'Error: ' + (err.data?.message || err.message), color: 'error' })
  } finally {
    saving.value = false
  }
}

const showDeleteModal = ref(false)
const deleting = ref(false)

function confirmDelete() {
  showDeleteModal.value = true
}

async function deleteTrip() {
  deleting.value = true
  try {
    await $fetch(`/api/trips/${id}`, { method: 'DELETE' as any })
    toast.add({ title: 'Trip voided', color: 'success' })
    await router.push('/trips')
  } catch (err: any) {
    toast.add({ title: 'Error: ' + (err.data?.message || err.message), color: 'error' })
  } finally {
    deleting.value = false
    showDeleteModal.value = false
  }
}
</script>
