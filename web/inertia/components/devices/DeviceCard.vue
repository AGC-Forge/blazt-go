<script setup lang="ts">
import {
  EllipsisVertical,
  QrCode,
  RefreshCw,
  RotateCw,
  LogOut,
  Pencil,
  Trash2,
  Activity,
  Smartphone,
  BadgeCheck,
} from '@lucide/vue'
import DeviceStatusBadge from './DeviceStatusBadge.vue'
import type { Device } from './types'
import { timeAgo } from '~/lib/time'

export type DeviceAction =
  'connect' | 'reconnect' | 'restart' | 'logout' | 'rename' | 'remove' | 'check'

const props = defineProps<{ device: Device; busy?: boolean }>()
const emit = defineEmits<{ action: [action: DeviceAction, device: Device] }>()
const { t, currentLocale } = useTrans()

const isWaha = computed(() => props.device.type === 'whatsapp_waha')
const lastSeen = computed(
  () =>
    timeAgo(props.device.lastSeenAt as string | null, currentLocale.value) ??
    t('devices.field.never')
)
const phone = computed(() => (props.device.phoneNumber ? `+${props.device.phoneNumber}` : '-'))
</script>

<template>
  <Card class="gap-3 py-4">
    <CardHeader class="flex flex-row items-start justify-between gap-3 px-4">
      <div class="flex min-w-0 items-center gap-3">
        <div
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          :class="
            isWaha
              ? 'bg-[#25D366]/15 text-green-700 dark:text-[#25D366]'
              : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
          "
        >
          <Smartphone v-if="isWaha" class="h-5 w-5" />
          <BadgeCheck v-else class="h-5 w-5" />
        </div>
        <div class="min-w-0">
          <CardTitle class="truncate text-base">{{ device.name }}</CardTitle>
          <p class="truncate text-xs text-muted-foreground">
            {{ t(`devices.type.${device.type}`) }}
            <span v-if="device.displayName"> · {{ device.displayName }}</span>
          </p>
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="ghost" size="icon" :disabled="busy" aria-label="Actions">
            <Spinner v-if="busy" />
            <EllipsisVertical v-else class="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-48">
          <DropdownMenuItem
            v-if="isWaha && device.status !== 'connected'"
            @click="emit('action', 'connect', device)"
          >
            <QrCode class="mr-2 h-4 w-4" /> {{ t('devices.action.connect') }}
          </DropdownMenuItem>
          <DropdownMenuItem @click="emit('action', 'check', device)">
            <Activity class="mr-2 h-4 w-4" /> {{ t('devices.action.check') }}
          </DropdownMenuItem>
          <DropdownMenuItem @click="emit('action', 'reconnect', device)">
            <RefreshCw class="mr-2 h-4 w-4" /> {{ t('devices.action.reconnect') }}
          </DropdownMenuItem>
          <DropdownMenuItem v-if="isWaha" @click="emit('action', 'restart', device)">
            <RotateCw class="mr-2 h-4 w-4" /> {{ t('devices.action.restart') }}
          </DropdownMenuItem>
          <DropdownMenuItem @click="emit('action', 'rename', device)">
            <Pencil class="mr-2 h-4 w-4" /> {{ t('devices.action.rename') }}
          </DropdownMenuItem>
          <DropdownMenuItem
            v-if="isWaha && device.status === 'connected'"
            @click="emit('action', 'logout', device)"
          >
            <LogOut class="mr-2 h-4 w-4" /> {{ t('devices.action.logout') }}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" @click="emit('action', 'remove', device)">
            <Trash2 class="mr-2 h-4 w-4" /> {{ t('devices.action.remove') }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </CardHeader>

    <CardContent class="grid grid-cols-2 gap-x-4 gap-y-2 px-4 text-sm">
      <div>
        <p class="text-xs text-muted-foreground">{{ t('devices.field.number') }}</p>
        <p class="font-medium tabular-nums">{{ phone }}</p>
      </div>
      <div>
        <p class="text-xs text-muted-foreground">Status</p>
        <DeviceStatusBadge :status="device.status" />
      </div>
      <div>
        <p class="text-xs text-muted-foreground">
          {{ isWaha ? t('devices.field.session') : t('devices.field.phone_number_id') }}
        </p>
        <p class="truncate font-mono text-xs">
          {{ isWaha ? (device.wahaSessionName ?? '-') : (device.phoneNumberId ?? '-') }}
        </p>
      </div>
      <div>
        <p class="text-xs text-muted-foreground">{{ t('devices.field.last_seen') }}</p>
        <p class="text-xs">{{ lastSeen }}</p>
      </div>
      <p
        v-if="device.lastError && device.status !== 'connected'"
        class="col-span-2 text-xs text-destructive"
      >
        {{ device.lastError }}
      </p>
    </CardContent>
  </Card>
</template>
