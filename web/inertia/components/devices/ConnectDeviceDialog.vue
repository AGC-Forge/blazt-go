<script setup lang="ts">
import { CheckCircle2, Copy, RefreshCw } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { api, type ApiError } from '~/composables/useApi'
import type { ConnectMethod, Device } from './types'

const props = defineProps<{ device: Device | null }>()
const open = defineModel<boolean>('open', { default: false })
const { t } = useTrans()

const method = ref<ConnectMethod>('qr')
const qr = ref<string | null>(null)
const code = ref<string | null>(null)
const phone = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
let qrTimer: ReturnType<typeof setInterval> | undefined

const connected = computed(() => props.device?.status === 'connected')

function stopTimer() {
  if (qrTimer) clearInterval(qrTimer)
  qrTimer = undefined
}

async function loadQr() {
  if (!props.device || connected.value) return
  loading.value = !qr.value
  error.value = null
  try {
    const res = await api.get<{ qr: string | null; status: string }>(
      `/app/devices/${props.device.id}/qr`
    )
    qr.value = res.qr
  } catch (e) {
    error.value = (e as ApiError).message
  } finally {
    loading.value = false
  }
}

async function requestCode() {
  if (!props.device) return
  loading.value = true
  error.value = null
  try {
    const res = await api.post<{ code: string }>(`/app/devices/${props.device.id}/pairing-code`, {
      phoneNumber: phone.value || undefined,
    })
    code.value = res.code
  } catch (e) {
    const err = e as ApiError
    error.value = err.fields?.phoneNumber ?? err.message
  } finally {
    loading.value = false
  }
}

async function copyCode() {
  if (!code.value) return
  await navigator.clipboard.writeText(code.value)
  toast.success(t('devices.toast.code_copied'))
}

// WhatsApp rotates the QR about every 20 seconds.
function startQr() {
  stopTimer()
  loadQr()
  qrTimer = setInterval(loadQr, 15_000)
}

watch(
  () => [open.value, props.device?.id] as const,
  ([isOpen]) => {
    stopTimer()
    qr.value = null
    code.value = null
    error.value = null
    if (!isOpen || !props.device) return
    method.value = (props.device.connectMethod as ConnectMethod) ?? 'qr'
    phone.value = props.device.phoneNumber ?? ''
    if (method.value === 'qr') startQr()
  },
  { immediate: true }
)

watch(method, (m) => {
  error.value = null
  if (!open.value) return
  if (m === 'qr') startQr()
  else stopTimer()
})

watch(connected, (isConnected) => {
  if (isConnected) stopTimer()
})

onBeforeUnmount(stopTimer)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ t('devices.connect.title') }}</DialogTitle>
        <DialogDescription v-if="device">{{ device.name }}</DialogDescription>
      </DialogHeader>

      <div v-if="connected" class="flex flex-col items-center gap-3 py-6 text-center">
        <CheckCircle2 class="h-14 w-14 text-emerald-500" />
        <p class="text-lg font-semibold">{{ t('devices.connect.connected') }}</p>
        <p class="text-sm text-muted-foreground">
          {{ t('devices.connect.connected_desc') }}
          <span v-if="device?.phoneNumber" class="font-medium">+{{ device.phoneNumber }}</span>
        </p>
      </div>

      <Tabs v-else v-model="method" class="w-full">
        <TabsList class="grid w-full grid-cols-2">
          <TabsTrigger value="qr">{{ t('devices.method.qr') }}</TabsTrigger>
          <TabsTrigger value="pairing_code">{{ t('devices.method.pairing_code') }}</TabsTrigger>
        </TabsList>

        <TabsContent value="qr" class="flex flex-col items-center gap-3 pt-2">
          <div class="flex h-64 w-64 items-center justify-center rounded-xl border bg-white p-2">
            <img v-if="qr" :src="qr" alt="WhatsApp QR code" class="h-full w-full" />
            <div v-else class="flex flex-col items-center gap-2 text-sm text-zinc-500">
              <Spinner />
              {{ loading ? t('devices.connect.qr_loading') : t('devices.connect.waiting') }}
            </div>
          </div>
          <p class="text-center text-sm text-muted-foreground">
            {{ t('devices.connect.qr_help') }}
          </p>
          <Button variant="outline" size="sm" @click="loadQr">
            <RefreshCw class="h-4 w-4" /> {{ t('devices.connect.refresh') }}
          </Button>
        </TabsContent>

        <TabsContent value="pairing_code" class="flex flex-col gap-4 pt-2">
          <Field>
            <FieldLabel for="pair-phone">{{ t('devices.field.phone') }}</FieldLabel>
            <Input
              id="pair-phone"
              v-model="phone"
              inputmode="tel"
              :placeholder="t('devices.field.phone_placeholder')"
            />
          </Field>
          <Button :disabled="loading" @click="requestCode">
            <Spinner v-if="loading" /> {{ t('devices.connect.get_code') }}
          </Button>
          <div v-if="code" class="flex flex-col items-center gap-2 rounded-xl border p-4">
            <p class="font-mono text-3xl font-bold tracking-[0.3em]">{{ code }}</p>
            <Button variant="ghost" size="sm" @click="copyCode">
              <Copy class="h-4 w-4" /> {{ t('common.copy') }}
            </Button>
            <p class="text-center text-sm text-muted-foreground">
              {{ t('devices.connect.pairing_help') }}
            </p>
          </div>
        </TabsContent>
      </Tabs>

      <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

      <DialogFooter>
        <Button :variant="connected ? 'default' : 'outline'" @click="open = false">
          {{ connected ? t('common.done') : t('common.close') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
