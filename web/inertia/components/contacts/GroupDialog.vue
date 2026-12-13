<script setup lang="ts">
import { api, type ApiError } from '~/composables/useApi'
import type { ContactGroup } from './types'

const props = withDefaults(defineProps<{ group?: ContactGroup | null; endpoint?: string }>(), {
  group: null,
  endpoint: '/app/tools/contacts/groups',
})
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [group: ContactGroup] }>()
const { t } = useTrans()

const form = reactive({ name: '', description: '' })
const errors = ref<Record<string, string>>({})
const error = ref<string | null>(null)
const saving = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  form.name = props.group?.name ?? ''
  form.description = props.group?.description ?? ''
  errors.value = {}
  error.value = null
})

async function submit() {
  saving.value = true
  errors.value = {}
  error.value = null
  try {
    const body = { name: form.name, description: form.description || undefined }
    const res = props.group
      ? await api.patch<{ group: ContactGroup }>(`${props.endpoint}/${props.group.id}`, body)
      : await api.post<{ group: ContactGroup }>(props.endpoint, body)
    open.value = false
    emit('saved', { ...res.group, count: res.group.count ?? props.group?.count ?? 0 })
  } catch (e) {
    const err = e as ApiError
    errors.value = err.fields ?? {}
    if (!Object.keys(errors.value).length) error.value = err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>{{
          group ? t('contacts.group.rename') : t('contacts.group.new')
        }}</DialogTitle>
      </DialogHeader>
      <form class="flex flex-col gap-4" @submit.prevent="submit">
        <FieldGroup>
          <Field>
            <FieldLabel for="group-name">{{ t('contacts.group.name') }}</FieldLabel>
            <Input id="group-name" v-model="form.name" required :aria-invalid="!!errors.name" />
            <FieldError v-if="errors.name">{{ errors.name }}</FieldError>
          </Field>
          <Field>
            <FieldLabel for="group-desc">{{ t('contacts.group.description') }}</FieldLabel>
            <Input id="group-desc" v-model="form.description" />
          </Field>
        </FieldGroup>
        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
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
