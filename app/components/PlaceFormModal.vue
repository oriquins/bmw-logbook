<template>
  <UModal v-model:open="isOpen" scrollable>
    <template #content>
      <UCard>
        <template #header>
          <h3 class="text-lg font-semibold">{{ form._id ? 'Edit place' : 'Save place' }}</h3>
        </template>

        <form class="space-y-4" @submit.prevent="save">
          <UFormField label="Name" required class="w-full">
            <UInput v-model="form.name" placeholder="e.g. Customer Müller GmbH, Office, Home" class="w-full" />
          </UFormField>
          <UFormField label="Address" class="w-full">
            <AddressAutocomplete
              v-model="form.address"
              placeholder="Street, postcode, city"
              @select="(s) => (pick = { label: s.shortName, lat: s.lat, lng: s.lng })"
            />
          </UFormField>
          <UFormField label="Default purpose" help="Pre-filled when you pick this place for a trip." class="w-full">
            <USelectMenu v-model="purposeChoice" :items="purposeItems" value-key="value" class="w-full" />
          </UFormField>
          <UFormField label="Business reason" class="w-full">
            <UInput v-model="form.businessDestination" placeholder="e.g. customer meeting, service visit" class="w-full" />
          </UFormField>
          <UFormField label="Business partner" class="w-full">
            <UInput v-model="form.businessContact" placeholder="e.g. Müller GmbH, Mr. Schmidt" class="w-full" />
          </UFormField>
        </form>

        <template #footer>
          <div class="flex justify-end gap-3">
            <UButton variant="ghost" @click="isOpen = false">Cancel</UButton>
            <UButton :loading="saving" :disabled="!form.name.trim()" @click="save">Save</UButton>
          </div>
        </template>
      </UCard>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { Place } from '~/types'

const props = defineProps<{
  /** Startwerte, z. B. aus dem Fahrtformular; mit _id wird ein bestehender Ort bearbeitet */
  initial?: Partial<Place> | null
}>()

const isOpen = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  saved: [place: Place]
}>()

const toast = useToast()
const { refresh } = usePlaces()

const purposeItems = [
  { label: 'No default', value: 'none' },
  { label: 'Business', value: 'business' },
  { label: 'Private', value: 'private' },
]

const form = reactive({
  _id: undefined as string | undefined,
  name: '',
  address: '',
  businessDestination: '',
  businessContact: '',
})
const purposeChoice = ref<string>('none')
// Koordinaten des gewählten Adressvorschlags (nur gültig, solange der Text dazu passt)
const pick = ref<{ label: string; lat: number; lng: number } | null>(null)

// Beim Öffnen mit den Startwerten füllen
watch(isOpen, (open) => {
  if (!open) return
  const i = props.initial ?? {}
  form._id = i._id
  form.name = i.name ?? ''
  form.address = i.address ?? ''
  form.businessDestination = i.businessDestination ?? ''
  form.businessContact = i.businessContact ?? ''
  purposeChoice.value = i.purpose || 'none'
  pick.value = i.location && i.address ? { label: i.address, ...i.location } : null
})

const saving = ref(false)

async function save() {
  if (!form.name.trim()) return
  saving.value = true
  try {
    const body = {
      name: form.name.trim(),
      address: form.address.trim(),
      location: pick.value && pick.value.label === form.address ? { lat: pick.value.lat, lng: pick.value.lng } : null,
      purpose: purposeChoice.value === 'none' ? '' : purposeChoice.value,
      businessDestination: form.businessDestination.trim(),
      businessContact: form.businessContact.trim(),
    }
    const place = form._id
      ? await $fetch<Place>(`/api/places/${form._id}`, { method: 'PATCH' as any, body })
      : await $fetch<Place>('/api/places', { method: 'POST', body })
    await refresh()
    toast.add({ title: 'Place saved', icon: 'i-heroicons-check', color: 'success' })
    emit('saved', place)
    isOpen.value = false
  } catch (err: any) {
    toast.add({ title: 'Error: ' + (err.data?.message || err.message), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>
