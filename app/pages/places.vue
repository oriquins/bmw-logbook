<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Places</h1>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Saved places appear first in every address field and pre-fill purpose, business reason and partner.
        </p>
      </div>
      <UButton icon="i-heroicons-plus" size="sm" @click="openForm(null)">
        Add place
      </UButton>
    </div>

    <!-- Gespeicherte Orte -->
    <UCard>
      <template #header>
        <h3 class="font-semibold text-gray-900 dark:text-white">Saved places</h3>
      </template>
      <p v-if="!places.length" class="text-sm text-gray-500 dark:text-gray-400">
        No places yet. Add one, or save a frequent destination from the list below.
      </p>
      <ul v-else class="divide-y divide-gray-100 dark:divide-gray-800">
        <li v-for="place in places" :key="place._id" class="flex items-center justify-between gap-3 py-3">
          <div class="min-w-0 text-sm">
            <div class="flex items-center gap-2">
              <span class="font-medium truncate">{{ place.name }}</span>
              <UBadge v-if="place.purpose" :color="place.purpose === 'business' ? 'info' : 'secondary'" size="sm">
                {{ place.purpose === 'business' ? 'Business' : 'Private' }}
              </UBadge>
              <UIcon
                v-if="!place.location"
                name="i-heroicons-exclamation-circle"
                class="h-4 w-4 text-amber-500"
                title="No coordinates – pick the address from the suggestions to add them"
              />
            </div>
            <div class="text-gray-500 dark:text-gray-400 truncate">{{ place.address || '–' }}</div>
            <div v-if="place.businessDestination || place.businessContact" class="text-xs text-gray-500 dark:text-gray-400 truncate">
              {{ [place.businessDestination, place.businessContact].filter(Boolean).join(' · ') }}
            </div>
          </div>
          <div class="flex shrink-0 gap-1">
            <UButton size="xs" variant="ghost" icon="i-heroicons-pencil-square" title="Edit" @click="openForm(place)" />
            <UButton size="xs" variant="ghost" color="error" icon="i-heroicons-trash" title="Delete" @click="removePlace(place)" />
          </div>
        </li>
      </ul>
    </UCard>

    <!-- Häufige Ziele als Vorschlag -->
    <UCard v-if="suggestions.length">
      <template #header>
        <h3 class="font-semibold text-gray-900 dark:text-white">Frequent destinations</h3>
      </template>
      <ul class="divide-y divide-gray-100 dark:divide-gray-800">
        <li v-for="s in suggestions" :key="s.address" class="flex items-center justify-between gap-3 py-2">
          <div class="min-w-0 text-sm">
            <div class="truncate">{{ s.address }}</div>
            <div class="text-xs text-gray-500 dark:text-gray-400">
              {{ s.count }} trips · last {{ new Date(s.lastVisit).toLocaleDateString('en-US') }}
            </div>
          </div>
          <UButton size="xs" variant="soft" icon="i-heroicons-bookmark" class="shrink-0" @click="saveSuggestion(s)">
            Save as place
          </UButton>
        </li>
      </ul>
    </UCard>

    <PlaceFormModal v-model:open="showForm" :initial="formInitial" @saved="loadSuggestions" />
  </div>
</template>

<script setup lang="ts">
import type { Place, PlaceSuggestion } from '~/types'

const toast = useToast()
const { places, refresh } = usePlaces()

await refresh()

const suggestions = ref<PlaceSuggestion[]>([])

async function loadSuggestions() {
  try {
    suggestions.value = await $fetch<PlaceSuggestion[]>('/api/places/suggestions')
  } catch {
    suggestions.value = []
  }
}
await loadSuggestions()

const showForm = ref(false)
const formInitial = ref<Partial<Place> | null>(null)

function openForm(place: Place | null) {
  formInitial.value = place ? { ...place } : null
  showForm.value = true
}

function saveSuggestion(s: PlaceSuggestion) {
  formInitial.value = {
    name: '',
    address: s.address,
    location: s.location,
    purpose: s.purpose === 'business' || s.purpose === 'private' ? s.purpose : '',
  }
  showForm.value = true
}

async function removePlace(place: Place) {
  if (!confirm(`Delete place "${place.name}"? Trips that used it keep their addresses.`)) return
  try {
    await $fetch(`/api/places/${place._id}`, { method: 'DELETE' as any })
    await refresh()
    await loadSuggestions()
    toast.add({ title: 'Place deleted', color: 'success' })
  } catch (err: any) {
    toast.add({ title: 'Error: ' + (err.data?.message || err.message), color: 'error' })
  }
}
</script>
