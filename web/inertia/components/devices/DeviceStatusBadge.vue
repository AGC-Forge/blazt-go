<script setup lang="ts">
const props = defineProps<{ status: string }>()
const { t } = useTrans()

const styles: Record<string, { dot: string; text: string }> = {
  connected: { dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  connecting: { dot: 'bg-amber-500 animate-pulse', text: 'text-amber-700 dark:text-amber-400' },
  disconnected: { dot: 'bg-zinc-400', text: 'text-muted-foreground' },
  failed: { dot: 'bg-red-500', text: 'text-red-700 dark:text-red-400' },
}
const style = computed(() => styles[props.status] ?? styles.disconnected)
</script>

<template>
  <span class="inline-flex items-center gap-1.5 text-xs font-medium" :class="style.text">
    <span class="h-2 w-2 rounded-full" :class="style.dot" />
    {{ t(`devices.status.${status}`) }}
  </span>
</template>
