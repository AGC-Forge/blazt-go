<script setup lang="ts">
import { Plus, Smartphone, Wifi, WifiOff, Trash2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import MetaHead from '@/components/MetaHead.vue'
import DeviceCard, { type DeviceAction } from '~/components/devices/DeviceCard.vue'
import AddDeviceDialog from '~/components/devices/AddDeviceDialog.vue'
import ConnectDeviceDialog from '~/components/devices/ConnectDeviceDialog.vue'
import RenameDeviceDialog from '~/components/devices/RenameDeviceDialog.vue'
import type { Device } from '~/components/devices/types'
import { api, type ApiError } from '~/composables/useApi'
import { useRealtime } from '~/composables/useRealtime'
import { useAlert } from '~/composables/useAlert'

const props = defineProps<{
  devices: Device[]
  stats: { total: number; online: number; offline: number; removed: number }
}>()

const { t } = useTrans()
const alert = useAlert()

const devices = ref<Device[]>([...props.devices])
const removed = ref(props.stats.removed)
const busy = ref<Record<string, boolean>>({})

const addOpen = ref(false)
const connectOpen = ref(false)
const renameOpen = ref(false)
const selectedId = ref<string | null>(null)
const selected = computed(() => devices.value.find((d) => d.id === selectedId.value) ?? null)

const statCards = computed(() => {
  const online = devices.value.filter((d) => d.status === 'connected').length
  return [
    { key: 'total', value: devices.value.length, icon: Smartphone, tone: 'text-foreground' },
    { key: 'online', value: online, icon: Wifi, tone: 'text-emerald-600 dark:text-emerald-400' },
    {
      key: 'offline',
      value: devices.value.length - online,
      icon: WifiOff,
      tone: 'text-amber-600 dark:text-amber-400',
    },
    { key: 'removed', value: removed.value, icon: Trash2, tone: 'text-muted-foreground' },
  ]
})

function upsert(device: Device) {
  const index = devices.value.findIndex((d) => d.id === device.id)
  if (index === -1) devices.value.unshift(device)
  else devices.value[index] = device
}

function drop(id: string) {
  const before = devices.value.length
  devices.value = devices.value.filter((d) => d.id !== id)
  if (devices.value.length < before) removed.value++
}

// Live status: the server pushes device changes to the user's personal channel.
let stopRealtime: (() => void) | undefined
onMounted(() => {
  stopRealtime = useRealtime().onPersonal((data) => {
    if (data?.type === 'device.updated' && data.device) upsert(data.device)
    if (data?.type === 'device.removed' && data.id) drop(data.id)
  })
})
onBeforeUnmount(() => stopRealtime?.())

function onCreated(device: Device) {
  upsert(device)
  toast.success(t('devices.toast.created'))
  if (device.type === 'whatsapp_waha') {
    selectedId.value = device.id
    connectOpen.value = true
  }
}

async function run(device: Device, path: string) {
  busy.value[device.id] = true
  try {
    const res = await api.post<{ device: Device }>(`/app/devices/${device.id}/${path}`)
    upsert(res.device)
    return res.device
  } catch (e) {
    toast.error((e as ApiError).message || t('common.error'))
  } finally {
    busy.value[device.id] = false
  }
}

async function onAction(action: DeviceAction, device: Device) {
  selectedId.value = device.id
  switch (action) {
    case 'connect':
      connectOpen.value = true
      return
    case 'rename':
      renameOpen.value = true
      return
    case 'check':
      await run(device, 'sync')
      return
    case 'restart':
      await run(device, 'restart')
      return
    case 'reconnect': {
      const updated = await run(device, 'reconnect')
      if (updated?.type === 'whatsapp_waha' && updated.status !== 'connected') {
        connectOpen.value = true
      }
      return
    }
    case 'logout': {
      const ok = await alert.alert('warning', t('devices.logout_confirm.title'), {
        description: t('devices.logout_confirm.description'),
        confirmLabel: t('devices.action.logout'),
        cancelLabel: t('common.cancel'),
      })
      if (ok) await run(device, 'logout')
      return
    }
    case 'remove': {
      const ok = await alert.alert('error', t('devices.remove_confirm.title'), {
        description: t('devices.remove_confirm.description'),
        confirmLabel: t('devices.action.remove'),
        cancelLabel: t('common.cancel'),
      })
      if (!ok) return
      busy.value[device.id] = true
      try {
        await api.del(`/app/devices/${device.id}`)
        drop(device.id)
        toast.success(t('devices.toast.removed'))
      } catch (e) {
        toast.error((e as ApiError).message || t('common.error'))
      } finally {
        busy.value[device.id] = false
      }
    }
  }
}
</script>

<template>
  <MetaHead :title="t('devices.title')" :description="t('devices.description')" />
  <App>
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('devices.title') }}</h2>
          <p class="text-muted-foreground">{{ t('devices.description') }}</p>
        </div>
        <Button @click="addOpen = true"> <Plus class="h-4 w-4" /> {{ t('devices.add') }} </Button>
      </div>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card v-for="s in statCards" :key="s.key" class="gap-1 py-4">
          <CardContent class="flex items-center justify-between px-4">
            <div>
              <p class="text-sm text-muted-foreground">{{ t(`devices.stats.${s.key}`) }}</p>
              <p class="text-2xl font-bold tabular-nums" :class="s.tone">{{ s.value }}</p>
            </div>
            <component :is="s.icon" class="h-6 w-6 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      <div v-if="devices.length" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <DeviceCard
          v-for="device in devices"
          :key="device.id"
          :device="device"
          :busy="busy[device.id]"
          @action="onAction"
        />
      </div>

      <Empty v-else class="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Smartphone /></EmptyMedia>
          <EmptyTitle>{{ t('devices.empty.title') }}</EmptyTitle>
          <EmptyDescription>{{ t('devices.empty.description') }}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button @click="addOpen = true"><Plus class="h-4 w-4" /> {{ t('devices.add') }}</Button>
        </EmptyContent>
      </Empty>
    </div>

    <AddDeviceDialog v-model:open="addOpen" @created="onCreated" />
    <ConnectDeviceDialog v-model:open="connectOpen" :device="selected" />
    <RenameDeviceDialog
      v-model:open="renameOpen"
      :device="selected"
      @saved="(d) => (upsert(d), toast.success(t('devices.toast.updated')))"
    />
  </App>
</template>
