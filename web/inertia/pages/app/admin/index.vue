<script setup lang="ts">
import MetaHead from '@/components/MetaHead.vue'
import { Users, ScrollText, SlidersHorizontal, Activity } from '@lucide/vue'

const { t } = useTrans()

// Each section gets its own page in Phase 7; for now the hub lists them.
const sections = [
  { key: 'admin.users', icon: Users },
  { key: 'admin.audit_logs', icon: ScrollText },
  { key: 'admin.settings', icon: SlidersHorizontal },
  { key: 'admin.system', icon: Activity },
]
</script>

<template>
  <MetaHead :title="t('admin.title')" />
  <App>
    <div class="flex flex-col gap-6">
      <div class="flex flex-col gap-2">
        <h2 class="text-3xl font-bold">{{ t('admin.title') }}</h2>
        <p class="text-lg text-muted-foreground">{{ t('admin.description') }}</p>
      </div>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card v-for="section in sections" :key="section.key">
          <CardHeader class="flex flex-row items-center gap-3">
            <component :is="section.icon" class="h-5 w-5 text-muted-foreground" />
            <CardTitle class="text-base">{{ t(section.key) }}</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary">{{ t('common.coming_soon') }}</Badge>
          </CardContent>
        </Card>
      </div>
    </div>
  </App>
</template>
