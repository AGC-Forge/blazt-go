<script setup lang="ts">
import FlagIcon from 'vue3-flag-icons'
import 'vue3-flag-icons/styles'

/** Country flag as an image (emoji flags do not render on Windows). */
withDefaults(defineProps<{ code: string | null | undefined; size?: number; title?: string }>(), {
  size: 14,
  title: undefined,
})
</script>

<template>
  <FlagIcon
    v-if="code && code.length === 2"
    :code="code.toLowerCase() as any"
    :size="size"
    :title="title ?? ''"
    class="inline-block shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgb(0_0_0/0.08)]"
  />
</template>
