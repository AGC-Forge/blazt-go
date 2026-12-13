<script setup lang="ts">
import { Activity, ChevronRight, ScrollText, SlidersHorizontal, Users } from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'

const props = defineProps<{
  stats: {
    users: number
    suspended: number
    auditToday: number
    maintenance: boolean
    registrationOpen: boolean
  }
}>()
const { t } = useTrans()

const sections = computed(() => [
  {
    key: 'users',
    href: '/app/admin/users',
    icon: Users,
    note: t('admin.hub.users', { count: props.stats.users, suspended: props.stats.suspended }),
  },
  {
    key: 'audit_logs',
    href: '/app/admin/audit-logs',
    icon: ScrollText,
    note: t('admin.hub.audit', { count: props.stats.auditToday }),
  },
  {
    key: 'settings',
    href: '/app/admin/settings',
    icon: SlidersHorizontal,
    note: [
      props.stats.maintenance ? t('admin.hub.maintenance_on') : null,
      props.stats.registrationOpen
        ? t('admin.hub.registration_open')
        : t('admin.hub.registration_closed'),
    ]
      .filter(Boolean)
      .join(' · '),
  },
  { key: 'system', href: '/app/admin/system', icon: Activity, note: t('admin.hub.system') },
])
</script>

<template>
  <MetaHead :title="t('admin.title')" />
  <App>
    <div class="flex flex-col gap-6">
      <div>
        <h2 class="text-2xl font-bold sm:text-3xl">{{ t('admin.title') }}</h2>
        <p class="text-muted-foreground">{{ t('admin.description') }}</p>
      </div>
      <p
        v-if="stats.maintenance"
        class="rounded-md bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400"
      >
        {{ t('admin.hub.maintenance_banner') }}
      </p>
      <div class="grid gap-4 sm:grid-cols-2">
        <Link v-for="s in sections" :key="s.key" :href="s.href" class="group">
          <Card class="h-full transition group-hover:border-primary">
            <CardHeader class="flex flex-row items-start gap-3">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <component :is="s.icon" class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <CardTitle class="flex items-center justify-between gap-2 text-base">
                  {{ t(`admin.${s.key}`) }}
                  <ChevronRight
                    class="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5"
                  />
                </CardTitle>
                <CardDescription class="mt-1">{{ s.note }}</CardDescription>
              </div>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  </App>
</template>
