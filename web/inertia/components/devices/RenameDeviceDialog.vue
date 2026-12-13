<script setup lang="ts">
import { api, type ApiError } from '~/composables/useApi'
import type { Device } from './types'

const props = defineProps<{ device: Device | null }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [device: Device] }>()
const { t } = useTrans()

const name = ref('')
const error = ref<string | null>(null)
const saving = ref(false)

watch(open, (isOpen) => {
  if (isOpen) {
    name.value = props.device?.name ?? ''
    error.value = null
  }
})

async function submit() {
  if (!props.device) return
  saving.value = true
  error.value = null
  try {
    const res = await api.patch<{ device: Device }>(`/app/devices/${props.device.id}`, {
      name: name.value,
    })
    open.value = false
    emit('saved', res.device)
  } catch (e) {
    const err = e as ApiError
    error.value = err.fields?.name ?? err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>{{ t('devices.action.rename') }}</DialogTitle>
      </DialogHeader>
      <form class="flex flex-col gap-4" @submit.prevent="submit">
        <Field>
          <FieldLabel for="rename-device">{{ t('devices.field.name') }}</FieldLabel>
          <Input id="rename-device" v-model="name" required :aria-invalid="!!error" />
          <FieldError v-if="error">{{ error }}</FieldError>
        </Field>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="open = false">{{
            t('common.cancel')
          }}</Button>
          <Button type="submit" :disabled="saving">
            <Spinner v-if="saving" /> {{ t('common.save') }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
