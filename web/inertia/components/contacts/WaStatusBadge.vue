<script setup lang="ts">
const props = defineProps<{ status: string; optedOut?: boolean }>()
const { t } = useTrans()

const styles: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  inactive: 'bg-red-500/15 text-red-700 dark:text-red-400',
  not_checked: 'bg-muted text-muted-foreground',
}
const cls = computed(() => styles[props.status] ?? styles.not_checked)
</script>

<template>
  <div class="flex flex-wrap items-center gap-1">
    <span class="rounded-md px-2 py-0.5 text-xs font-medium" :class="cls">
      {{ t(`contacts.status.${status}`) }}
    </span>
    <span
      v-if="optedOut"
      class="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400"
    >
      {{ t('contacts.opted_out') }}
    </span>
  </div>
</template>
