<script setup lang="ts">
import { BadgeCheck, ChevronLeft, Smartphone } from '@lucide/vue'
import { api, type ApiError } from '~/composables/useApi'
import type { ConnectMethod, Device } from './types'

type DeviceType = 'whatsapp_waha' | 'whatsapp_meta'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ created: [device: Device] }>()
const { t } = useTrans()

const step = ref<'type' | 'form'>('type')
const type = ref<DeviceType>('whatsapp_waha')
const saving = ref(false)
const error = ref<string | null>(null)
const errors = ref<Record<string, string>>({})
const form = reactive({
  name: '',
  method: 'qr' as ConnectMethod,
  phoneNumber: '',
  accessToken: '',
  phoneNumberId: '',
  wabaId: '',
})

watch(open, (isOpen) => {
  if (!isOpen) return
  step.value = 'type'
  error.value = null
  errors.value = {}
  Object.assign(form, {
    name: '',
    method: 'qr',
    phoneNumber: '',
    accessToken: '',
    phoneNumberId: '',
    wabaId: '',
  })
})

function choose(value: DeviceType) {
  type.value = value
  step.value = 'form'
}

async function submit() {
  saving.value = true
  error.value = null
  errors.value = {}
  const body =
    type.value === 'whatsapp_waha'
      ? {
          type: type.value,
          name: form.name,
          method: form.method,
          phoneNumber: form.method === 'pairing_code' ? form.phoneNumber : undefined,
        }
      : {
          type: type.value,
          name: form.name,
          accessToken: form.accessToken,
          phoneNumberId: form.phoneNumberId,
          wabaId: form.wabaId,
        }
  try {
    const res = await api.post<{ device: Device }>('/app/devices', body)
    open.value = false
    emit('created', res.device)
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
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ t('devices.add') }}</DialogTitle>
        <DialogDescription>
          {{ step === 'type' ? t('devices.choose_type') : t(`devices.type.${type}`) }}
        </DialogDescription>
      </DialogHeader>

      <div v-if="step === 'type'" class="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          class="flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition hover:border-primary hover:bg-accent"
          @click="choose('whatsapp_waha')"
        >
          <Smartphone class="h-6 w-6 text-green-600 dark:text-[#25D366]" />
          <span class="font-semibold">{{ t('devices.type.whatsapp_waha') }}</span>
          <span class="text-sm text-muted-foreground">{{ t('devices.waha_desc') }}</span>
        </button>
        <button
          type="button"
          class="flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition hover:border-primary hover:bg-accent"
          @click="choose('whatsapp_meta')"
        >
          <BadgeCheck class="h-6 w-6 text-blue-600 dark:text-blue-400" />
          <span class="font-semibold">{{ t('devices.type.whatsapp_meta') }}</span>
          <span class="text-sm text-muted-foreground">{{ t('devices.meta_desc') }}</span>
        </button>
      </div>

      <form v-else class="flex flex-col gap-4" @submit.prevent="submit">
        <FieldGroup>
          <Field>
            <FieldLabel for="device-name">{{ t('devices.field.name') }}</FieldLabel>
            <Input
              id="device-name"
              v-model="form.name"
              required
              :placeholder="t('devices.field.name_placeholder')"
              :aria-invalid="!!errors.name"
            />
            <FieldError v-if="errors.name">{{ errors.name }}</FieldError>
          </Field>

          <template v-if="type === 'whatsapp_waha'">
            <Field>
              <FieldLabel>{{ t('devices.method') }}</FieldLabel>
              <RadioGroup v-model="form.method" class="grid grid-cols-2 gap-2">
                <Label
                  v-for="m in ['qr', 'pairing_code'] as const"
                  :key="m"
                  :for="`method-${m}`"
                  class="flex cursor-pointer items-center gap-2 rounded-lg border p-3 has-data-[state=checked]:border-primary"
                >
                  <RadioGroupItem :id="`method-${m}`" :value="m" />
                  {{ t(`devices.method.${m}`) }}
                </Label>
              </RadioGroup>
            </Field>
            <Field v-if="form.method === 'pairing_code'">
              <FieldLabel for="device-phone">{{ t('devices.field.phone') }}</FieldLabel>
              <Input
                id="device-phone"
                v-model="form.phoneNumber"
                inputmode="tel"
                required
                :placeholder="t('devices.field.phone_placeholder')"
                :aria-invalid="!!errors.phoneNumber"
              />
              <FieldError v-if="errors.phoneNumber">{{ errors.phoneNumber }}</FieldError>
            </Field>
          </template>

          <template v-else>
            <Field>
              <FieldLabel for="meta-token">{{ t('devices.field.access_token') }}</FieldLabel>
              <Input
                id="meta-token"
                v-model="form.accessToken"
                type="password"
                autocomplete="off"
                required
                :aria-invalid="!!errors.accessToken"
              />
              <FieldDescription>{{ t('devices.field.access_token_help') }}</FieldDescription>
              <FieldError v-if="errors.accessToken">{{ errors.accessToken }}</FieldError>
            </Field>
            <Field>
              <FieldLabel for="meta-phone-id">{{ t('devices.field.phone_number_id') }}</FieldLabel>
              <Input
                id="meta-phone-id"
                v-model="form.phoneNumberId"
                inputmode="numeric"
                required
                :aria-invalid="!!errors.phoneNumberId"
              />
              <FieldError v-if="errors.phoneNumberId">{{ errors.phoneNumberId }}</FieldError>
            </Field>
            <Field>
              <FieldLabel for="meta-waba-id">{{ t('devices.field.waba_id') }}</FieldLabel>
              <Input
                id="meta-waba-id"
                v-model="form.wabaId"
                inputmode="numeric"
                required
                :aria-invalid="!!errors.wabaId"
              />
              <FieldError v-if="errors.wabaId">{{ errors.wabaId }}</FieldError>
            </Field>
          </template>
        </FieldGroup>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <DialogFooter class="gap-2">
          <Button type="button" variant="ghost" @click="step = 'type'">
            <ChevronLeft class="h-4 w-4" /> {{ t('common.back') }}
          </Button>
          <Button type="submit" :disabled="saving">
            <Spinner v-if="saving" /> {{ t('devices.add') }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
