<script setup lang="ts">
import { BookUser, ChevronRight, History, LayoutTemplate, ShieldCheck, Phone } from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'

defineProps<{ contactCount: number }>()
const { t } = useTrans()

const tools = [
  { key: 'contacts', href: '/app/tools/contacts', icon: BookUser, ready: true },
  { key: 'validator', href: '/app/tools/validator', icon: ShieldCheck, ready: true },
  { key: 'templates', href: '/app/tools/templates', icon: LayoutTemplate, ready: true },
  { key: 'history', href: '/app/history', icon: History, ready: true },
  { key: 'numbergenerator', href: '/app/tools/number-generator', icon: Phone, ready: true },
]
</script>

<template>
  <MetaHead :title="t('tools.title')" :description="t('tools.description')" />
  <App>
    <div class="flex flex-col gap-6">
      <div>
        <h2 class="text-2xl font-bold sm:text-3xl">{{ t('tools.title') }}</h2>
        <p class="text-muted-foreground">{{ t('tools.description') }}</p>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <component
          :is="tool.ready ? Link : 'div'"
          v-for="tool in tools"
          :key="tool.key"
          :href="tool.href ?? undefined"
          class="group"
          :class="tool.ready ? '' : 'pointer-events-none opacity-60'"
        >
          <Card class="h-full transition group-hover:border-primary">
            <CardHeader class="flex flex-row items-start gap-3">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <component :is="tool.icon" class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <CardTitle class="flex items-center justify-between gap-2 text-base">
                  {{ t(`tools.${tool.key}.title`) }}
                  <Badge v-if="!tool.ready" variant="secondary">{{
                    t('common.coming_soon')
                  }}</Badge>
                  <ChevronRight
                    v-else
                    class="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5"
                  />
                </CardTitle>
                <CardDescription class="mt-1">{{
                  t(`tools.${tool.key}.description`)
                }}</CardDescription>
                <p v-if="tool.key === 'contacts'" class="mt-3 text-sm font-medium">
                  {{ t('tools.contacts.count', { count: contactCount.toLocaleString() }) }}
                </p>
              </div>
            </CardHeader>
          </Card>
        </component>
      </div>
    </div>
  </App>
</template>
