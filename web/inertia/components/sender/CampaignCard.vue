<script setup lang="ts">
import { Eye, Pause, Play, Square, Trash2 } from '@lucide/vue'
import type { Campaign } from './types'
import { STATUS_CLASS } from './types'
import { timeAgo } from '~/lib/time'

const props = defineProps<{ campaign: Campaign; busy?: boolean }>()
const emit = defineEmits<{ open: []; pause: []; resume: []; stop: []; remove: [] }>()
const { t, currentLocale } = useTrans()

const done = computed(
  () => props.campaign.sentCount + props.campaign.failedCount + props.campaign.skippedCount
)
const percent = computed(() =>
  props.campaign.total ? Math.round((done.value / props.campaign.total) * 100) : 0
)
const finished = computed(() => ['stopped', 'completed', 'failed'].includes(props.campaign.status))

// Live countdown to the next message.
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 1000)))
onBeforeUnmount(() => clearInterval(timer))
const nextIn = computed(() => {
  if (props.campaign.status !== 'running' || !props.campaign.nextSendAt) return null
  const seconds = Math.max(
    0,
    Math.round((new Date(props.campaign.nextSendAt).getTime() - now.value) / 1000)
  )
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
  if (seconds >= 60) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  return `${seconds}s`
})
const n = (v: number) => (v ?? 0).toLocaleString()
</script>

<template>
  <Card class="gap-3 py-4">
    <CardContent class="flex flex-col gap-3 px-4">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <p class="truncate font-medium">{{ campaign.name }}</p>
          <p class="truncate text-xs text-muted-foreground">
            {{ (campaign.devices ?? []).map((d) => d.name).join(', ') || '-' }} ·
            {{ timeAgo(campaign.createdAt, currentLocale) }}
          </p>
        </div>
        <span
          class="shrink-0 rounded-md px-2 py-0.5 text-xs font-medium"
          :class="STATUS_CLASS[campaign.status]"
        >
          {{ t(`sender.status.${campaign.status}`) }}
        </span>
      </div>

      <div class="flex flex-col gap-1">
        <Progress :model-value="percent" />
        <div class="flex justify-between text-xs tabular-nums text-muted-foreground">
          <span>{{ n(done) }} / {{ n(campaign.total) }}</span>
          <span>{{ percent }}%</span>
        </div>
      </div>

      <div class="grid grid-cols-4 gap-2 text-center text-xs">
        <div>
          <p class="text-base font-semibold tabular-nums">{{ n(campaign.sentCount) }}</p>
          <p class="text-muted-foreground">{{ t('sender.count.sent') }}</p>
        </div>
        <div>
          <p class="text-base font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {{ n(campaign.deliveredCount) }}
          </p>
          <p class="text-muted-foreground">{{ t('sender.count.delivered') }}</p>
        </div>
        <div>
          <p class="text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            {{ n(campaign.readCount) }}
          </p>
          <p class="text-muted-foreground">{{ t('sender.count.read') }}</p>
        </div>
        <div>
          <p class="text-base font-semibold tabular-nums text-red-600 dark:text-red-400">
            {{ n(campaign.failedCount) }}
          </p>
          <p class="text-muted-foreground">{{ t('sender.count.failed') }}</p>
        </div>
      </div>

      <p
        v-if="campaign.pauseReason"
        class="text-xs"
        :class="
          campaign.status === 'paused'
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-muted-foreground'
        "
      >
        {{ t(`sender.reason.${campaign.pauseReason}`) }}
        <template v-if="nextIn"> {{ t('sender.next_in', { time: nextIn }) }}</template>
      </p>
      <p v-else-if="nextIn" class="text-xs text-muted-foreground">
        {{ t('sender.next_in', { time: nextIn }) }}
      </p>

      <div class="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" @click="emit('open')"
          ><Eye class="h-4 w-4" /> {{ t('sender.detail') }}</Button
        >
        <Button
          v-if="campaign.status === 'running'"
          size="sm"
          variant="secondary"
          :disabled="busy"
          @click="emit('pause')"
        >
          <Pause class="h-4 w-4" /> {{ t('sender.pause') }}
        </Button>
        <Button
          v-if="campaign.status === 'paused'"
          size="sm"
          :disabled="busy"
          @click="emit('resume')"
        >
          <Play class="h-4 w-4" /> {{ t('sender.resume') }}
        </Button>
        <Button v-if="!finished" size="sm" variant="ghost" :disabled="busy" @click="emit('stop')">
          <Square class="h-4 w-4" /> {{ t('sender.stop') }}
        </Button>
        <Button
          v-else
          size="icon"
          variant="ghost"
          class="ml-auto h-8 w-8"
          :disabled="busy"
          :aria-label="t('common.delete')"
          @click="emit('remove')"
        >
          <Trash2 class="h-4 w-4" />
        </Button>
      </div>
    </CardContent>
  </Card>
</template>
