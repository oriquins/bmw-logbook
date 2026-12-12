<template>
  <div class="relative w-full">
    <UInput
      v-model="inputValue"
      :placeholder="placeholder"
      :class="inputClass"
      autocomplete="off"
      @input="onInput"
      @keydown.down.prevent="moveDown"
      @keydown.up.prevent="moveUp"
      @keydown.enter.prevent="selectHighlighted"
      @keydown.escape="close"
      @blur="onBlur"
      @focus="onFocus"
    />

    <!-- Suggestions dropdown: gespeicherte Orte zuerst, dann Adresssuche -->
    <ul
      v-if="open && (items.length || loading)"
      class="absolute z-50 mt-1 w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden max-h-80 overflow-y-auto"
    >
      <li
        v-for="(item, i) in items"
        :key="item.key"
        class="px-3 py-2 text-sm cursor-pointer flex items-start gap-2"
        :class="i === highlighted
          ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'"
        @mousedown.prevent="selectItem(item)"
      >
        <template v-if="item.kind === 'place'">
          <UIcon name="i-heroicons-bookmark" class="h-4 w-4 mt-0.5 flex-shrink-0 text-blue-500" />
          <span class="min-w-0">
            <span class="block truncate font-medium">{{ item.place.name }}</span>
            <span v-if="item.place.address && item.place.address !== item.place.name" class="block truncate text-xs text-gray-500 dark:text-gray-400">
              {{ item.place.address }}
            </span>
          </span>
        </template>
        <template v-else>
          <UIcon name="i-heroicons-map-pin" class="h-4 w-4 mt-0.5 flex-shrink-0 text-gray-400" />
          <span class="truncate">{{ item.suggestion.shortName }}</span>
        </template>
      </li>

      <li v-if="loading" class="px-3 py-2 text-sm text-gray-400 flex items-center gap-2">
        <UIcon name="i-heroicons-arrow-path" class="h-4 w-4 animate-spin" />
        Searching...
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { Place } from '~/types'
import { placeAddressValue, placeMatches } from '~/utils/places'

interface Suggestion {
  lat: number
  lng: number
  displayName: string
  shortName: string
}

type Item =
  | { kind: 'place'; key: string; place: Place }
  | { kind: 'geo'; key: string; suggestion: Suggestion }

interface Props {
  modelValue: string
  placeholder?: string
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: 'Enter address...',
  class: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** Adresse mit Koordinaten gewählt (Suchergebnis oder Ort mit Koordinaten) */
  'select': [suggestion: Suggestion]
  /** Gespeicherter Ort gewählt (zusätzlich zu "select") */
  'place': [place: Place]
}>()

const { places, ensureLoaded } = usePlaces()

const inputClass = computed(() => `w-full ${props.class}`)
const inputValue = ref(props.modelValue)
const geoSuggestions = ref<Suggestion[]>([])
const loading = ref(false)
const open = ref(false)
const highlighted = ref(-1)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const MAX_PLACES = 6

const items = computed<Item[]>(() => {
  const placeItems: Item[] = places.value
    .filter(p => placeMatches(p, inputValue.value))
    .slice(0, MAX_PLACES)
    .map(p => ({ kind: 'place', key: `p-${p._id}`, place: p }))
  const geoItems: Item[] = geoSuggestions.value.map((s, i) => ({ kind: 'geo', key: `g-${i}`, suggestion: s }))
  return [...placeItems, ...geoItems]
})

watch(() => props.modelValue, (val) => {
  if (val !== inputValue.value) inputValue.value = val
})

function onInput() {
  // Don't emit to parent on every keystroke — only on select/blur
  // This prevents parent re-renders while typing
  highlighted.value = -1
  open.value = true

  if (debounceTimer) clearTimeout(debounceTimer)
  if (inputValue.value.length < 3) {
    geoSuggestions.value = []
    return
  }

  debounceTimer = setTimeout(search, 400)
}

async function search() {
  loading.value = true
  open.value = true
  try {
    const results = await $fetch<Suggestion[]>(`/api/geocode?q=${encodeURIComponent(inputValue.value)}&limit=6`)
    geoSuggestions.value = Array.isArray(results) ? results : []
  } catch {
    geoSuggestions.value = []
  } finally {
    loading.value = false
  }
}

function selectItem(item: Item) {
  if (item.kind === 'place') {
    const value = placeAddressValue(item.place)
    inputValue.value = value
    emit('update:modelValue', value)
    if (item.place.location) {
      emit('select', { ...item.place.location, displayName: item.place.address, shortName: value })
    }
    emit('place', item.place)
  } else {
    inputValue.value = item.suggestion.shortName
    emit('update:modelValue', item.suggestion.shortName)
    emit('select', item.suggestion)
  }
  close()
}

function selectHighlighted() {
  const item = items.value[highlighted.value]
  if (item) selectItem(item)
}

function moveDown() {
  if (highlighted.value < items.value.length - 1) highlighted.value++
}

function moveUp() {
  if (highlighted.value > 0) highlighted.value--
}

function close() {
  open.value = false
  highlighted.value = -1
}

async function onFocus() {
  await ensureLoaded()
  // Bei leerem Feld direkt die gespeicherten Orte anbieten
  if (items.value.length) open.value = true
}

function onBlur() {
  // Sync final typed value to parent when leaving the field
  emit('update:modelValue', inputValue.value)
  // Small delay so mousedown on suggestion fires first
  setTimeout(close, 150)
}
</script>
