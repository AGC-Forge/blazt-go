<script setup lang="ts">
import { CheckCircle2, CircleAlert } from '@lucide/vue'
import type { ContactGroup, ContactImport } from './types'

const props = defineProps<{ record: ContactImport; groups?: ContactGroup[]; compact?: boolean }>()
const { t } = useTrans()

const done = computed(() => ['completed', 'failed'].includes(props.record.status))
const percent = computed(() => {
  if (props.record.status === 'completed') return 100
  if (!props.record.totalRows) return 0
  return Math.min(100, Math.round((props.record.processedRows / props.record.totalRows) * 100))
})
const groupName = computed(
  () => props.groups?.find((g) => g.id === props.record.groupId)?.name ?? null
)
const counts = computed(() => [
  {
    key: 'created',
    value: props.record.createdCount,
    cls: 'text-emerald-600 dark:text-emerald-400',
  },
  { key: 'existing', value: props.record.existingCount, cls: 'text-sky-600 dark:text-sky-400' },
  {
    key: 'duplicate',
    value: props.record.duplicateCount,
    cls: 'text-amber-600 dark:text-amber-400',
  },
  { key: 'invalid', value: props.record.invalidCount, cls: 'text-red-600 dark:text-red-400' },
])
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center justify-between gap-2 text-sm">
      <span class="flex min-w-0 items-center gap-2 font-medium">
        <CheckCircle2
          v-if="record.status === 'completed'"
          class="h-4 w-4 shrink-0 text-emerald-500"
        />
        <CircleAlert
          v-else-if="record.status === 'failed'"
          class="h-4 w-4 shrink-0 text-destructive"
        />
        <Spinner v-else class="shrink-0" />
        <span class="truncate">
          {{ record.fileName ?? t('contacts.import.pasted') }}
          <span v-if="groupName" class="text-muted-foreground"> → {{ groupName }}</span>
        </span>
      </span>
      <span class="shrink-0 text-muted-foreground">{{
        t(`contacts.import.status.${record.status}`)
      }}</span>
    </div>
    <Progress v-if="!done || !compact" :model-value="percent" />
    <p v-if="!compact" class="text-xs text-muted-foreground">
      {{ t('contacts.import.rows', { done: record.processedRows, total: record.totalRows }) }}
    </p>
    <div class="grid grid-cols-4 gap-2 text-center">
      <div v-for="c in counts" :key="c.key" class="rounded-lg border p-2">
        <p class="text-lg font-bold tabular-nums" :class="c.cls">{{ c.value }}</p>
        <p class="text-[11px] leading-tight text-muted-foreground">
          {{ t(`contacts.import.count.${c.key}`) }}
        </p>
      </div>
    </div>
    <p v-if="record.error" class="text-sm text-destructive">{{ record.error }}</p>
    <details v-if="!compact && record.invalidSamples.length" class="text-sm">
      <summary class="cursor-pointer text-muted-foreground">
        {{ t('contacts.import.invalid_rows') }}
      </summary>
      <ul class="mt-2 max-h-40 overflow-y-auto rounded-lg border p-2 font-mono text-xs">
        <li v-for="s in record.invalidSamples" :key="s.line">
          <span class="text-muted-foreground">#{{ s.line }}</span> {{ s.value }}
        </li>
      </ul>
    </details>
  </div>
</template>
