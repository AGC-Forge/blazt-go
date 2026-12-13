<script setup lang="ts">
import { router, usePage } from '@inertiajs/vue3'

/** Shown while an admin is logged in as another user; one click goes back. */
const page = usePage<{
  impersonator?: { email: string; name: string | null } | null
  user?: { email: string }
}>()
const { t } = useTrans()
const impersonator = computed(() => page.props.impersonator ?? null)
const leaving = ref(false)

function stop() {
  leaving.value = true
  router.post('/impersonate/stop', {}, { onFinish: () => (leaving.value = false) })
}
</script>

<template>
  <div
    v-if="impersonator"
    class="fixed inset-x-0 bottom-20 z-[60] mx-auto flex w-fit max-w-[calc(100%-1rem)] items-center gap-3 rounded-full border border-amber-500/40 bg-amber-50 px-4 py-2 text-sm text-amber-900 shadow-lg md:top-20 md:bottom-auto dark:bg-amber-950 dark:text-amber-200"
  >
    <span class="truncate">{{
      t('admin.impersonating_banner', { email: page.props.user?.email ?? '' })
    }}</span>
    <Button
      size="sm"
      variant="outline"
      class="h-7 shrink-0 rounded-full"
      :disabled="leaving"
      @click="stop"
    >
      {{ t('admin.impersonate_stop') }}
    </Button>
  </div>
</template>
