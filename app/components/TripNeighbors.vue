<template>
  <div v-if="vin && (data?.previous || data?.next)" class="rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/40 px-3 py-2 text-xs space-y-1.5">
    <div v-if="data?.previous" class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <span class="text-gray-500 dark:text-gray-400">Previous trip:</span>
        arrived
        <span class="font-medium">{{ data.previous.endTime ? formatDateTimeShort(data.previous.endTime) : 'still in progress' }}</span>
        <span v-if="data.previous.endAddress"> at <span class="font-medium">{{ data.previous.endAddress }}</span></span>
        <div v-if="startsTooEarly" class="text-amber-600 dark:text-amber-400 mt-0.5">
          Departure is before the previous trip ended.
        </div>
      </div>
      <UButton
        v-if="showUseButton && data.previous.endAddress"
        type="button"
        size="xs"
        variant="soft"
        class="shrink-0"
        @click="emit('use-previous', data.previous)"
      >
        Use as departure
      </UButton>
    </div>
    <div v-if="data?.next">
      <span class="text-gray-500 dark:text-gray-400">Next trip:</span>
      departs
      <span class="font-medium">{{ formatDateTimeShort(data.next.startTime) }}</span>
      <span v-if="data.next.startAddress"> from <span class="font-medium">{{ data.next.startAddress }}</span></span>
      <div v-if="endsTooLate" class="text-amber-600 dark:text-amber-400 mt-0.5">
        Arrival is after the next trip started.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TripNeighbor } from '~/types'
import { formatDateTimeShort, fromDateTimeLocal } from '~/utils/datetime'

// Zeigt die Fahrt direkt vor und nach dem eingegebenen Zeitpunkt,
// damit man beim Nachtragen sieht, in welches Zeitfenster die Fahrt passen muss.
const props = withDefaults(defineProps<{
  vin?: string
  /** Abfahrt im datetime-local-Format */
  startTime?: string
  /** Ankunft im datetime-local-Format */
  endTime?: string
  /** Eigene Fahrt beim Bearbeiten ausschließen */
  excludeId?: string
  showUseButton?: boolean
}>(), { showUseButton: true })

const emit = defineEmits<{
  /** Vorherige Fahrt wurde geladen (z. B. um die Startadresse vorzubelegen) */
  'previous': [trip: TripNeighbor | null]
  'use-previous': [trip: TripNeighbor]
}>()

const data = ref<{ previous: TripNeighbor | null; next: TripNeighbor | null } | null>(null)

async function load() {
  if (!props.vin) {
    data.value = null
    return
  }
  try {
    const params: Record<string, string> = { vin: props.vin }
    const time = props.startTime ? fromDateTimeLocal(props.startTime) : null
    if (time) params.time = time
    if (props.excludeId) params.exclude = props.excludeId
    data.value = await $fetch<{ previous: TripNeighbor | null; next: TripNeighbor | null }>(
      '/api/trips/neighbors',
      { params },
    )
    emit('previous', data.value?.previous ?? null)
  } catch {
    data.value = null
  }
}

watch(() => [props.vin, props.startTime, props.excludeId], load, { immediate: true })

const startsTooEarly = computed(() => {
  const prevEnd = data.value?.previous?.endTime
  if (!prevEnd || !props.startTime) return false
  return new Date(props.startTime).getTime() < new Date(prevEnd).getTime()
})

const endsTooLate = computed(() => {
  const nextStart = data.value?.next?.startTime
  if (!nextStart || !props.endTime) return false
  return new Date(props.endTime).getTime() > new Date(nextStart).getTime()
})
</script>
