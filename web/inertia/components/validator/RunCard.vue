<script setup lang="ts">
import { Ban, Eye, Play, Trash2 } from '@lucide/vue'
import type { ValidationRun, ValidatorDevice } from './types'
import { timeAgo } from '~/lib/time'

const props = defineProps<{ run: ValidationRun; devices: ValidatorDevice[]; busy?: boolean }>()
const emit = defineEmits<{ open: []; cancel: []; resume: []; remove: [] }>()
const { t, currentLocale } = useTrans()

const active = computed(() => ['pending', 'running'].includes(props.run.status))
const percent = computed(() =>
  props.run.total ? Math.round((props.run.processed / props.run.total) * 100) : 0
)
const device = computed(() => props.devices.find((d) => d.id === props.run.channelId))
const statusClass = computed(
  () =>
    ({
      running: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
      pending: 'bg-muted text-muted-foreground',
      paused: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
      completed: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
      cancelled: 'bg-muted text-muted-foreground',
      failed: 'bg-red-500/15 text-red-700 dark:text-red-400',
    })[props.run.status] ?? 'bg-muted'
)
</script>

<template>
  <Card class="gap-3 py-4">
    <CardContent class="flex flex-col gap-3 px-4">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <p class="truncate text-sm font-medium">
            {{ t(`validator.mode.${run.mode}`) }}
            <span class="text-muted-foreground"
              >· {{ (run.total ?? 0).toLocaleString() }} {{ t('validator.numbers') }}</span
            >
          </p>
          <p class="truncate text-xs text-muted-foreground">
            {{ device?.name ?? t('validator.device_removed') }} ·
            {{ timeAgo(run.createdAt, currentLocale) }}
          </p>
        </div>
        <span class="shrink-0 rounded-md px-2 py-0.5 text-xs font-medium" :class="statusClass">
          {{ t(`validator.status.${run.status}`) }}
        </span>
      </div>

      <div class="flex flex-col gap-1">
        <Progress :model-value="percent" />
        <div class="flex justify-between text-xs text-muted-foreground tabular-nums">
          <span
            >{{ (run.processed ?? 0).toLocaleString() }} /
            {{ (run.total ?? 0).toLocaleString() }}</span
          >
          <span>{{ percent }}%</span>
        </div>
      </div>

      <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
        <span class="text-emerald-600 dark:text-emerald-400"
          >{{ t('validator.result.active') }}: {{ (run.activeCount ?? 0).toLocaleString() }}</span
        >
        <span class="text-red-600 dark:text-red-400"
          >{{ t('validator.result.inactive') }}:
          {{ (run.inactiveCount ?? 0).toLocaleString() }}</span
        >
        <span v-if="run.errorCount" class="text-amber-600 dark:text-amber-400"
          >{{ t('validator.result.error') }}: {{ run.errorCount }}</span
        >
        <span v-if="run.invalidCount" class="text-muted-foreground"
          >{{ t('validator.result.invalid') }}: {{ run.invalidCount }}</span
        >
      </div>

      <p v-if="run.error" class="text-xs text-destructive">
        {{ t(`validator.errors.${run.error}`) }}
      </p>

      <div class="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" @click="emit('open')">
          <Eye class="h-4 w-4" /> {{ t('validator.view_results') }}
        </Button>
        <Button
          v-if="run.status === 'paused' || run.status === 'failed'"
          size="sm"
          :disabled="busy"
          @click="emit('resume')"
        >
          <Play class="h-4 w-4" /> {{ t('validator.resume') }}
        </Button>
        <Button
          v-if="active || run.status === 'paused'"
          size="sm"
          variant="ghost"
          :disabled="busy"
          @click="emit('cancel')"
        >
          <Ban class="h-4 w-4" /> {{ t('validator.cancel') }}
        </Button>
        <Button
          v-else
          size="sm"
          variant="ghost"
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
