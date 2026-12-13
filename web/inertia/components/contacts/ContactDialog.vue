<script setup lang="ts">
import { api, type ApiError } from '~/composables/useApi'
import type { ContactGroup, ContactRow } from './types'
import { countryOptions } from './countries'

const props = defineProps<{
  contact?: ContactRow | null
  groups: ContactGroup[]
  countries: string[]
  defaultGroupId?: string | null
}>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [contact: ContactRow, existing: boolean] }>()
const { t, currentLocale } = useTrans()

const form = reactive({ name: '', phone: '', country: 'ID', groupIds: [] as string[] })
const errors = ref<Record<string, string>>({})
const error = ref<string | null>(null)
const saving = ref(false)
const options = computed(() => countryOptions(props.countries, currentLocale.value))

watch(open, (isOpen) => {
  if (!isOpen) return
  const c = props.contact
  form.name = c?.name ?? ''
  form.phone = c?.phone ?? ''
  form.country = c?.country ?? 'ID'
  form.groupIds = c ? [...c.groupIds] : props.defaultGroupId ? [props.defaultGroupId] : []
  errors.value = {}
  error.value = null
})

function toggleGroup(id: string, checked: boolean | 'indeterminate') {
  form.groupIds =
    checked === true ? [...new Set([...form.groupIds, id])] : form.groupIds.filter((g) => g !== id)
}

async function submit() {
  saving.value = true
  errors.value = {}
  error.value = null
  const body = {
    name: form.name || undefined,
    phone: form.phone,
    country: form.country || undefined,
    groupIds: form.groupIds,
  }
  try {
    const res = props.contact
      ? await api.patch<{ contact: ContactRow }>(`/app/tools/contacts/${props.contact.id}`, body)
      : await api.post<{ contact: ContactRow; existing: boolean }>('/app/tools/contacts', body)
    open.value = false
    emit('saved', res.contact, 'existing' in res ? !!res.existing : false)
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
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ contact ? t('contacts.edit') : t('contacts.add') }}</DialogTitle>
        <DialogDescription>{{ t('contacts.add_help') }}</DialogDescription>
      </DialogHeader>
      <form class="flex flex-col gap-4" @submit.prevent="submit">
        <FieldGroup>
          <Field>
            <FieldLabel for="contact-name">{{ t('contacts.field.name') }}</FieldLabel>
            <Input id="contact-name" v-model="form.name" :aria-invalid="!!errors.name" />
            <FieldError v-if="errors.name">{{ errors.name }}</FieldError>
          </Field>
          <div class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
            <Field>
              <FieldLabel for="contact-country">{{ t('contacts.field.country') }}</FieldLabel>
              <NativeSelect id="contact-country" v-model="form.country">
                <NativeSelectOption v-for="o in options" :key="o.code" :value="o.code">
                  {{ o.label }}
                </NativeSelectOption>
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel for="contact-phone">{{ t('contacts.field.phone') }}</FieldLabel>
              <Input
                id="contact-phone"
                v-model="form.phone"
                inputmode="tel"
                required
                placeholder="0812 3456 7890"
                :aria-invalid="!!errors.phone"
              />
              <FieldError v-if="errors.phone">{{ errors.phone }}</FieldError>
            </Field>
          </div>
          <Field v-if="groups.length">
            <FieldLabel>{{ t('contacts.field.groups') }}</FieldLabel>
            <div class="flex max-h-40 flex-col gap-2 overflow-y-auto rounded-lg border p-3">
              <Label
                v-for="g in groups"
                :key="g.id"
                class="flex cursor-pointer items-center gap-2 font-normal"
              >
                <Checkbox
                  :model-value="form.groupIds.includes(g.id)"
                  @update:model-value="(v) => toggleGroup(g.id, v)"
                />
                {{ g.name }}
              </Label>
            </div>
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
