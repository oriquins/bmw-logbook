<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Trips</h1>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          {{ total }} trip{{ total !== 1 ? 's' : '' }} found
        </p>
      </div>
      <div class="flex items-center gap-3">
        <UButton icon="i-heroicons-plus" size="sm" @click="openAddTrip">
          Add manual trip
        </UButton>
        <UButton icon="i-heroicons-arrow-down-tray" variant="outline" size="sm" @click="navigateTo('/export')">
          Export
        </UButton>
      </div>
    </div>

    <!-- Filters -->
    <UCard>
      <div class="flex flex-wrap gap-3">
        <USelectMenu
          v-model="filters.vin"
          :items="vehicleOptions"
          value-key="value"
          placeholder="All vehicles"
          size="sm"
          class="w-44"
        />
        <USelectMenu
          v-model="filters.year"
          :items="yearOptions"
          value-key="value"
          placeholder="Year"
          size="sm"
          class="w-28"
        />
        <USelectMenu
          v-model="filters.month"
          :items="monthOptions"
          value-key="value"
          placeholder="Month"
          size="sm"
          class="w-32"
        />
        <USelectMenu
          v-model="filters.purpose"
          :items="purposeOptions"
          value-key="value"
          placeholder="Purpose"
          size="sm"
          class="w-40"
        />
        <UCheckbox v-model="filters.showVoided" label="Show voided" class="self-center" />
        <UButton
          v-if="hasActiveFilters"
          variant="ghost"
          size="sm"
          icon="i-heroicons-x-mark"
          @click="clearFilters"
        >
          Clear filters
        </UButton>
      </div>
    </UCard>

    <!-- Lückenprüfung: Fahrten, die nicht am Ziel der vorherigen Fahrt beginnen -->
    <UAlert
      v-if="gaps.length > 0"
      icon="i-heroicons-exclamation-triangle"
      color="warning"
      variant="subtle"
      :title="`${gaps.length} gap${gaps.length !== 1 ? 's' : ''} in the logbook`"
      description="A trip does not start where the previous trip ended. Add the missing trip or correct the addresses."
    >
      <template #actions>
        <UButton size="xs" color="warning" variant="outline" @click="showGapList = !showGapList">
          {{ showGapList ? 'Hide' : 'Show' }}
        </UButton>
      </template>
    </UAlert>

    <UCard v-if="showGapList && gaps.length > 0">
      <ul class="divide-y divide-gray-200 dark:divide-gray-800">
        <li
          v-for="gap in gaps"
          :key="`${gap.previousTripId}-${gap.nextTripId}`"
          class="flex items-center justify-between gap-3 py-2"
        >
          <div class="min-w-0 text-sm">
            <div class="text-xs text-gray-500 dark:text-gray-400">{{ formatGapPeriod(gap) }}</div>
            <div class="truncate">
              <span class="font-medium">{{ gap.fromAddress || 'Unknown' }}</span>
              →
              <span class="font-medium">{{ gap.toAddress || 'Unknown' }}</span>
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400">{{ gapDetails(gap) }}</div>
          </div>
          <UButton size="xs" icon="i-heroicons-plus" class="shrink-0" @click="openGapTrip(gap)">
            Add missing trip
          </UButton>
        </li>
      </ul>
    </UCard>

    <!-- Bulk actions -->
    <div v-if="selectedTripIds.size > 0" class="flex items-center gap-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
      <span class="text-sm font-medium text-blue-700 dark:text-blue-300">
        {{ selectedTripIds.size }} trip{{ selectedTripIds.size !== 1 ? 's' : '' }} selected
      </span>
      <USelectMenu
        v-model="bulkPurpose"
        :items="purposeOptions.slice(1)"
        placeholder="Classify as..."
        size="sm"
        class="w-44"
      />
      <UButton size="sm" :disabled="!bulkPurpose" @click="applyBulkClassify">
        Apply
      </UButton>
      <UButton
        color="error"
        variant="soft"
        size="sm"
        icon="i-heroicons-no-symbol"
        :loading="deletingBulk"
        title="Voided trips disappear from lists and totals but stay visible in the export"
        @click="deleteBulk"
      >
        Void
      </UButton>
      <UButton variant="ghost" size="sm" @click="selectedTripIds.clear()">
        Deselect all
      </UButton>
    </div>

    <!-- Trips List -->
    <div v-if="loading" class="space-y-3">
      <USkeleton v-for="i in 5" :key="i" class="h-20 rounded-lg" />
    </div>

    <div
      v-else-if="trips.length === 0"
      class="text-center py-16 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800"
    >
      <UIcon name="i-heroicons-map" class="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
      <p class="text-gray-500 dark:text-gray-400">No trips match the selected filters</p>
    </div>

    <div v-else class="space-y-2">
      <div v-for="trip in trips" :key="trip._id" class="relative">
        <div class="absolute left-3 top-3 z-10">
          <UCheckbox
            :model-value="selectedTripIds.has(trip._id!)"
            @update:model-value="(v) => toggleSelect(trip._id!, v)"
            @click.stop
          />
        </div>
        <div class="pl-10 pr-10">
          <TripCard
            :trip="trip"
            show-classify
            @click="navigateTo(`/trips/${trip._id}`)"
            @classify="(id, purpose) => classifyTrip(id, purpose)"
          />
        </div>
        <div v-if="!trip.voidedAt && trip.status !== 'in_progress'" class="absolute right-3 top-3 z-10">
          <UButton
            color="error"
            variant="ghost"
            icon="i-heroicons-no-symbol"
            size="xs"
            title="Void trip (stays visible in the export)"
            @click.stop="deleteTrip(trip._id!)"
          />
        </div>
        <!-- Liste ist absteigend sortiert: die Lücke liegt zwischen dieser Fahrt und der darunter -->
        <div v-if="gapByNextTripId[trip._id!]" class="pl-10 pr-10 mt-2">
          <div class="flex items-center justify-between gap-2 rounded-lg border border-dashed border-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
            <span class="truncate">
              <UIcon name="i-heroicons-exclamation-triangle" class="h-4 w-4 inline-block align-text-bottom" />
              Missing trip: {{ gapByNextTripId[trip._id!]!.fromAddress || 'Unknown' }} → {{ gapByNextTripId[trip._id!]!.toAddress || 'Unknown' }}
            </span>
            <UButton size="xs" color="warning" variant="soft" class="shrink-0" @click="openGapTrip(gapByNextTripId[trip._id!]!)">
              Add
            </UButton>
          </div>
        </div>
      </div>
    </div>

    <!-- Pagination -->
    <div v-if="pages > 1" class="flex justify-center">
      <UPagination v-model:page="currentPage" :total="total" :items-per-page="perPage" :sibling-count="3" />
    </div>

    <!-- Add Trip Modal -->
    <UModal v-model:open="showAddModal" scrollable>
      <template #content>
        <UCard>
          <template #header>
            <h3 class="text-lg font-semibold">Add manual trip</h3>
          </template>

          <form class="space-y-4" @submit.prevent="submitAddTrip">
            <UFormField label="Vehicle" required class="w-full">
              <USelectMenu v-model="newTrip.vin" :items="vehicleOptionsRequired" value-key="value" placeholder="Select vehicle" class="w-full" />
            </UFormField>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <UFormField label="Start time" required class="w-full">
                <UInput v-model="newTrip.startTime" type="datetime-local" class="w-full" />
              </UFormField>
              <UFormField label="End time" required :error="newTripTimeError ?? undefined" class="w-full">
                <UInput v-model="newTrip.endTime" type="datetime-local" class="w-full" />
              </UFormField>
            </div>
            <!-- Vorherige/nächste Fahrt: zeigt das Zeitfenster und belegt die Abfahrt vor -->
            <TripNeighbors
              :vin="newTrip.vin"
              :start-time="newTrip.startTime"
              :end-time="newTrip.endTime"
              @previous="onPreviousTrip"
              @use-previous="usePreviousAsStart"
            />
            <UFormField label="Departure address" class="w-full">
              <AddressAutocomplete
                v-model="newTrip.startAddress"
                placeholder="123 Main St, Munich"
                @select="(s) => (newTrip.startPick = { label: s.shortName, lat: s.lat, lng: s.lng })"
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
                @click="swapNewTripAddresses"
              >
                Swap
              </UButton>
            </div>
            <UFormField label="Destination address" class="w-full">
              <AddressAutocomplete
                v-model="newTrip.endAddress"
                placeholder="Destination address"
                @select="(s) => (newTrip.endPick = { label: s.shortName, lat: s.lat, lng: s.lng })"
                @place="(p) => onPlacePicked('end', p)"
              />
              <UButton
                v-if="newTrip.endAddress && !placeFor(newTrip.endPick, newTrip.endAddress)"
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
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <UFormField label="Distance (km)" class="w-full">
                <div class="flex gap-2">
                  <UInput v-model="newTrip.distanceKm" type="number" step="0.1" placeholder="0.0" class="w-full" />
                  <UButton
                    type="button"
                    variant="outline"
                    size="sm"
                    icon="i-heroicons-calculator"
                    :loading="calculatingDistance"
                    :disabled="!newTrip.startAddress || !newTrip.endAddress"
                    title="Calculate distance from addresses"
                    @click="calculateDistance"
                  />
                </div>
              </UFormField>
              <UFormField label="Purpose" class="w-full">
                <USelectMenu v-model="newTrip.purpose" :items="purposeOptions.slice(1)" value-key="value" class="w-full" />
              </UFormField>
            </div>
            <!-- Pflichtangaben für Dienstfahrten -->
            <div v-if="newTrip.purpose === 'business'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <UFormField label="Business reason" class="w-full">
                <UInput v-model="newTrip.businessDestination" placeholder="e.g. customer meeting" class="w-full" />
              </UFormField>
              <UFormField label="Business partner" class="w-full">
                <UInput v-model="newTrip.businessContact" placeholder="e.g. Müller GmbH" class="w-full" />
              </UFormField>
            </div>
            <UFormField label="Driver" class="w-full">
              <UInput v-model="newTrip.driver" placeholder="John Doe" class="w-full" />
            </UFormField>
            <UFormField label="Notes" class="w-full">
              <UTextarea v-model="newTrip.notes" placeholder="Optional notes" :rows="2" class="w-full" />
            </UFormField>
          </form>

          <template #footer>
            <div class="flex justify-end gap-3">
              <UButton variant="ghost" @click="showAddModal = false">Cancel</UButton>
              <UButton :loading="addingTrip" :disabled="!!newTripTimeError" @click="submitAddTrip">Add trip</UButton>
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
import type { Place, Trip, TripGap, TripNeighbor, Vehicle } from '~/types'
import { placeAddressValue, placePrefill } from '~/utils/places'
import { fromDateTimeLocal, timeOrderError, toDateTimeLocal } from '~/utils/datetime'

// Ort, den der Nutzer aus den Adressvorschlägen gewählt hat (inkl. Koordinaten)
interface LocationPick {
  label: string
  lat?: number
  lng?: number
  /** gespeicherter Ort, falls aus "Places" gewählt */
  place?: Place
}

const toast = useToast()

const { data: vehicles } = await useFetch<Vehicle[]>('/api/vehicles')
const vehicleOptions = computed(() => [
  { label: 'All vehicles', value: undefined },
  ...(vehicles.value || []).map(v => ({
    label: `${v.licensePlate || v.vin} (${v.make} ${v.model})`,
    value: v.vin,
  })),
])
const vehicleOptionsRequired = computed(() =>
  (vehicles.value || []).map(v => ({
    label: `${v.licensePlate || v.vin} (${v.make} ${v.model})`,
    value: v.vin,
  })),
)

const currentYear = new Date().getFullYear()
const filters = useState('trips-filters', () => ({
  vin: undefined as string | undefined,
  year: String(currentYear),
  month: undefined as string | undefined,
  purpose: undefined as string | undefined,
  showVoided: false,
}))

const yearOptions = Array.from({ length: 5 }, (_, i) => ({
  label: String(currentYear - i),
  value: String(currentYear - i),
}))

const monthOptions = [
  { label: 'All months', value: undefined },
  { label: 'January', value: '1' },
  { label: 'February', value: '2' },
  { label: 'March', value: '3' },
  { label: 'April', value: '4' },
  { label: 'May', value: '5' },
  { label: 'June', value: '6' },
  { label: 'July', value: '7' },
  { label: 'August', value: '8' },
  { label: 'September', value: '9' },
  { label: 'October', value: '10' },
  { label: 'November', value: '11' },
  { label: 'December', value: '12' },
]

const purposeOptions = [
  { label: 'All purposes', value: undefined },
  { label: 'Business', value: 'business' },
  { label: 'Private', value: 'private' },
  { label: 'Unclassified', value: 'unclassified' },
]

const hasActiveFilters = computed(() =>
  filters.value.vin || filters.value.month || filters.value.purpose || filters.value.showVoided || filters.value.year !== String(currentYear),
)

function clearFilters() {
  filters.value.vin = undefined
  filters.value.month = undefined
  filters.value.purpose = undefined
  filters.value.showVoided = false
  filters.value.year = String(currentYear)
}

const currentPage = useState('trips-page', () => 1)
const perPage = 20
const trips = ref<Trip[]>([])
const total = ref(0)
const pages = ref(0)
const loading = ref(false)

async function loadTrips() {
  loading.value = true
  try {
    const params: Record<string, string> = {
      page: String(currentPage.value),
      limit: String(perPage),
    }
    if (filters.value.vin) params.vin = filters.value.vin
    if (filters.value.year) params.year = filters.value.year
    if (filters.value.month) params.month = filters.value.month
    if (filters.value.purpose) params.purpose = filters.value.purpose
    if (filters.value.showVoided) params.voided = 'include'

    const [result] = await Promise.all([
      $fetch<{ trips: Trip[]; total: number; pages: number }>('/api/trips', { params }),
      loadGaps(),
    ])
    trips.value = result.trips
    total.value = result.total
    pages.value = result.pages
  } finally {
    loading.value = false
  }
}

// --- Lückenprüfung ---
const gaps = ref<TripGap[]>([])
const showGapList = ref(false)
const gapByNextTripId = computed<Record<string, TripGap>>(() =>
  Object.fromEntries(gaps.value.map(g => [g.nextTripId, g])),
)

async function loadGaps() {
  try {
    // Immer über das ganze Jahr und alle Zwecke prüfen, nicht nur über die aktuelle Seite
    const params: Record<string, string> = {}
    if (filters.value.vin) params.vin = filters.value.vin
    if (filters.value.year) params.year = filters.value.year
    const res = await $fetch<{ gaps: TripGap[] }>('/api/trips/gaps', { params })
    gaps.value = res.gaps
  } catch {
    gaps.value = []
  }
}

function formatGapPeriod(gap: TripGap): string {
  const fmt = (d: Date | string) =>
    new Date(d).toLocaleString('en-US', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
    })
  return gap.gapStart ? `${fmt(gap.gapStart)} – ${fmt(gap.gapEnd)}` : `before ${fmt(gap.gapEnd)}`
}

function gapDetails(gap: TripGap): string {
  const parts: string[] = []
  if (gap.straightLineKm !== null) parts.push(`${gap.straightLineKm.toFixed(1)} km apart (straight line)`)
  if (gap.odometerGapKm !== null && gap.odometerGapKm > 0) parts.push(`${gap.odometerGapKm.toFixed(1)} km on odometer`)
  if (gap.reasons.includes('address')) parts.push('addresses differ')
  if (gap.reasons.includes('missing')) parts.push('address missing')
  return parts.join(' · ')
}

// Öffnet "Add manual trip", vorausgefüllt mit Ort und Zeitfenster der Lücke
function openGapTrip(gap: TripGap) {
  newTrip.vin = gap.vin
  newTrip.startTime = toDateTimeLocal(gap.gapStart)
  newTrip.endTime = toDateTimeLocal(gap.gapEnd)
  newTrip.startAddress = gap.fromAddress
  newTrip.endAddress = gap.toAddress
  newTrip.startPick = gap.fromLocation ? { label: gap.fromAddress, ...gap.fromLocation } : null
  newTrip.endPick = gap.toLocation ? { label: gap.toAddress, ...gap.toLocation } : null
  newTrip.distanceKm = gap.odometerGapKm && gap.odometerGapKm > 0 ? String(gap.odometerGapKm) : ''
  newTrip.purpose = 'unclassified'
  newTrip.notes = ''
  newTrip.businessDestination = ''
  newTrip.businessContact = ''
  autoStartAddress.value = null
  showAddModal.value = true
}

// Öffnet "Add manual trip" mit leerem Formular; Fahrzeug aus dem Filter bzw. das einzige Fahrzeug
function openAddTrip() {
  newTrip.vin = filters.value.vin || (vehicleOptionsRequired.value.length === 1 ? vehicleOptionsRequired.value[0]!.value : newTrip.vin)
  newTrip.startTime = ''
  newTrip.endTime = ''
  newTrip.startAddress = ''
  newTrip.endAddress = ''
  newTrip.startPick = null
  newTrip.endPick = null
  newTrip.distanceKm = ''
  newTrip.purpose = 'unclassified'
  newTrip.notes = ''
  newTrip.businessDestination = ''
  newTrip.businessContact = ''
  autoStartAddress.value = null
  showAddModal.value = true
}

await loadTrips()

watch([filters, currentPage], () => {
  loadTrips()
}, { deep: true })

const selectedTripIds = reactive(new Set<string>())
const bulkPurpose = ref<string | undefined>(undefined)

function toggleSelect(id: string, selected: boolean) {
  if (selected) selectedTripIds.add(id)
  else selectedTripIds.delete(id)
}

async function applyBulkClassify() {
  if (!bulkPurpose.value || selectedTripIds.size === 0) return
  try {
    await Promise.all(
      [...selectedTripIds].map(id =>
        $fetch(`/api/trips/${id}`, { method: 'PATCH' as any, body: { purpose: bulkPurpose.value } }),
      ),
    )
    toast.add({ title: `${selectedTripIds.size} trips classified`, color: 'green' })
    selectedTripIds.clear()
    bulkPurpose.value = undefined
    await loadTrips()
  } catch {
    toast.add({ title: 'Failed to classify trips', color: 'red' })
  }
}

async function classifyTrip(id: string, purpose: string) {
  try {
    await $fetch(`/api/trips/${id}`, { method: 'PATCH' as any, body: { purpose } })
    const idx = trips.value.findIndex(t => t._id === id)
    if (idx !== -1) trips.value[idx].purpose = purpose as any
    toast.add({ title: 'Trip classified', color: 'green' })
  } catch {
    toast.add({ title: 'Failed to classify trip', color: 'red' })
  }
}

// Stornieren statt löschen: Fahrt bleibt im Export sichtbar, zählt aber nicht mehr mit
async function deleteTrip(id: string) {
  if (!confirm('Void this trip? It disappears from lists and totals but stays visible (struck through) in the export.')) return
  try {
    await $fetch(`/api/trips/${id}`, { method: 'DELETE' as any })
    selectedTripIds.delete(id)
    toast.add({ title: 'Trip voided', color: 'success' })
    await loadTrips()
  } catch (err: any) {
    toast.add({ title: 'Failed to void trip: ' + (err.data?.message || err.message), color: 'error' })
  }
}

const deletingBulk = ref(false)

async function deleteBulk() {
  if (selectedTripIds.size === 0) return
  if (!confirm(`Void ${selectedTripIds.size} trip(s)? They disappear from lists and totals but stay visible (struck through) in the export.`)) return
  deletingBulk.value = true
  try {
    await Promise.all([...selectedTripIds].map(id => $fetch(`/api/trips/${id}`, { method: 'DELETE' as any })))
    toast.add({ title: `${selectedTripIds.size} trips voided`, color: 'success' })
    selectedTripIds.clear()
    await loadTrips()
  } catch (err: any) {
    toast.add({ title: 'Failed to void trips: ' + (err.data?.message || err.message), color: 'error' })
  } finally {
    deletingBulk.value = false
  }
}

const showAddModal = ref(false)
const addingTrip = ref(false)
const calculatingDistance = ref(false)

async function calculateDistance() {
  if (!newTrip.startAddress || !newTrip.endAddress) return
  calculatingDistance.value = true
  try {
    const [from, to] = await Promise.all([
      $fetch<{ found: boolean; lat: number | null; lng: number | null }>(`/api/geocode?q=${encodeURIComponent(newTrip.startAddress)}`),
      $fetch<{ found: boolean; lat: number | null; lng: number | null }>(`/api/geocode?q=${encodeURIComponent(newTrip.endAddress)}`),
    ])
    if (from.found && to.found && from.lat && from.lng && to.lat && to.lng) {
      const route = await $fetch<{ distanceKm: number }>(
        `/api/route?fromLat=${from.lat}&fromLng=${from.lng}&toLat=${to.lat}&toLng=${to.lng}`,
      )
      newTrip.distanceKm = String(route.distanceKm)
    } else {
      toast.add({ title: 'Could not geocode one or both addresses', color: 'yellow' })
    }
  } catch {
    toast.add({ title: 'Distance calculation failed', color: 'red' })
  } finally {
    calculatingDistance.value = false
  }
}

const newTrip = reactive({
  vin: undefined as string | undefined,
  startTime: '',
  endTime: '',
  startAddress: '',
  endAddress: '',
  startPick: null as LocationPick | null,
  endPick: null as LocationPick | null,
  distanceKm: '',
  purpose: 'unclassified',
  businessDestination: '',
  businessContact: '',
  driver: '',
  notes: '',
})

const newTripTimeError = computed(() => timeOrderError(newTrip.startTime, newTrip.endTime))

// Abfahrt = Ziel der vorherigen Fahrt, solange der Nutzer die Abfahrt nicht selbst geändert hat
const autoStartAddress = ref<string | null>(null)

function usePreviousAsStart(prev: TripNeighbor) {
  newTrip.startAddress = prev.endAddress
  newTrip.startPick = prev.endLocation ? { label: prev.endAddress, ...prev.endLocation } : null
  autoStartAddress.value = prev.endAddress
}

function onPreviousTrip(prev: TripNeighbor | null) {
  if (!prev?.endAddress) return
  const untouched = !newTrip.startAddress || newTrip.startAddress === autoStartAddress.value
  if (untouched) usePreviousAsStart(prev)
}

function swapNewTripAddresses() {
  ;[newTrip.startAddress, newTrip.endAddress] = [newTrip.endAddress, newTrip.startAddress]
  ;[newTrip.startPick, newTrip.endPick] = [newTrip.endPick, newTrip.startPick]
  autoStartAddress.value = null
  applyPlacePrefill()
}

// --- Gespeicherte Orte ---

/** Gewählter Ort, solange der Adresstext noch zu ihm passt */
function placeFor(pick: LocationPick | null, address: string): Place | null {
  return pick && pick.label === address ? pick.place ?? null : null
}

function onPlacePicked(which: 'start' | 'end', place: Place) {
  const pick: LocationPick = { label: placeAddressValue(place), ...(place.location ?? {}), place }
  if (which === 'start') {
    newTrip.startPick = pick
    autoStartAddress.value = null
  } else {
    newTrip.endPick = pick
  }
  applyPlacePrefill()
}

// Zweck, Reisezweck und Geschäftspartner aus den gewählten Orten übernehmen
function applyPlacePrefill() {
  const prefill = placePrefill(
    placeFor(newTrip.startPick, newTrip.startAddress),
    placeFor(newTrip.endPick, newTrip.endAddress),
  )
  if (!prefill) return
  if (prefill.purpose) newTrip.purpose = prefill.purpose
  if (prefill.businessDestination !== undefined) newTrip.businessDestination = prefill.businessDestination
  if (prefill.businessContact !== undefined) newTrip.businessContact = prefill.businessContact
}

const showPlaceForm = ref(false)
const placeFormInitial = ref<Partial<Place> | null>(null)

function openSavePlace() {
  placeFormInitial.value = {
    name: '',
    address: newTrip.endAddress,
    location: locationFor(newTrip.endPick, newTrip.endAddress),
    purpose: newTrip.purpose === 'business' || newTrip.purpose === 'private' ? newTrip.purpose : '',
    businessDestination: newTrip.purpose === 'business' ? newTrip.businessDestination : '',
    businessContact: newTrip.purpose === 'business' ? newTrip.businessContact : '',
  }
  showPlaceForm.value = true
}

function onPlaceSaved(place: Place) {
  // Den neuen Ort direkt als Ziel übernehmen
  newTrip.endAddress = placeAddressValue(place)
  newTrip.endPick = { label: newTrip.endAddress, ...(place.location ?? {}), place }
}

// Koordinaten nur mitschicken, wenn die Adresse danach nicht mehr von Hand geändert wurde
function locationFor(pick: LocationPick | null, address: string) {
  return pick && pick.label === address && pick.lat != null && pick.lng != null
    ? { lat: pick.lat, lng: pick.lng }
    : null
}

async function submitAddTrip() {
  if (!newTrip.vin || !newTrip.startTime || !newTrip.endTime) {
    toast.add({ title: 'Vehicle, start time and end time are required', color: 'error' })
    return
  }
  if (newTripTimeError.value) {
    toast.add({ title: newTripTimeError.value, color: 'error' })
    return
  }
  addingTrip.value = true
  try {
    // datetime-local Inputs liefern zeitzonenlose Strings (z. B. "2026-11-05T10:00").
    // new Date(...) interpretiert solche Strings als lokale Zeit des ausführenden Systems,
    // wodurch Client und Server bei abweichender Zeitzone um eine Stunde versetzt speichern.
    // Daher hier explizit in UTC umwandeln, sodass der vom Nutzer gewählte Augenblick
    // eindeutig gespeichert und in der Anzeige wieder in Lokalzeit gezeigt wird.
    const startTime = fromDateTimeLocal(newTrip.startTime)
    const endTime = fromDateTimeLocal(newTrip.endTime)

    await $fetch('/api/trips', {
      method: 'POST',
      body: {
        vin: newTrip.vin,
        startTime,
        endTime,
        startAddress: newTrip.startAddress,
        endAddress: newTrip.endAddress,
        startLocation: locationFor(newTrip.startPick, newTrip.startAddress),
        endLocation: locationFor(newTrip.endPick, newTrip.endAddress),
        distanceKm: newTrip.distanceKm ? parseFloat(newTrip.distanceKm) : 0,
        purpose: newTrip.purpose,
        // Geschäftsangaben nur bei Dienstfahrten speichern
        businessDestination: newTrip.purpose === 'business' ? newTrip.businessDestination.trim() : '',
        businessContact: newTrip.purpose === 'business' ? newTrip.businessContact.trim() : '',
        driver: newTrip.driver,
        notes: newTrip.notes,
      },
    })
    toast.add({ title: 'Trip added', color: 'green' })
    showAddModal.value = false
    await loadTrips()
  } catch (err: any) {
    // Server-Prüfungen (z. B. Überschneidung) liefern ihre Meldung in err.data.message
    toast.add({ title: 'Error: ' + (err.data?.message || err.message), color: 'error' })
  } finally {
    addingTrip.value = false
  }
}
</script>
