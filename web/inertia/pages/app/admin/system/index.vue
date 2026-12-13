<script setup lang="ts">
import { ArrowLeft, CircleCheck, CircleX, RefreshCw } from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'
import { api } from '~/composables/useApi'

type Status = {
  checkedAt: string
  checks: { name: string; ok: boolean; ms: number; detail: string | null; error: string | null }[]
  queues: { queue: string; messages: number; consumers: number; dead: number }[]
  campaigns: { running: number; paused: number }
  sending: number
  process: { uptime: number; memoryMb: number; node: string }
}

const { t } = useTrans()
const status = ref<Status | null>(null)
const loading = ref(false)
const failed = ref(false)

async function load() {
  loading.value = true
  try {
    status.value = await api.get<Status>('/app/admin/system/status')
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  load()
  timer = setInterval(load, 10_000)
})
onBeforeUnmount(() => clearInterval(timer))

const healthy = computed(() => status.value?.checks.every((c) => c.ok) ?? false)
const uptime = (s: number) =>
  s >= 86_400
    ? `${Math.floor(s / 86_400)}d ${Math.floor((s % 86_400) / 3600)}h`
    : s >= 3600
      ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`
      : `${Math.floor(s / 60)}m`
</script>

<template>
  <MetaHead :title="t('admin.system')" />
  <App>
    <div class="flex flex-col gap-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/app/admin"
            class="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft class="h-4 w-4" /> {{ t('admin.title') }}
          </Link>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('admin.system') }}</h2>
          <p class="text-muted-foreground">{{ t('admin.system.description') }}</p>
        </div>
        <Button variant="outline" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          {{ t('admin.system.refresh') }}
        </Button>
      </div>

      <p v-if="failed" class="rounded-md bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400">
        {{ t('admin.system.unreachable') }}
      </p>

      <template v-if="status">
        <p
          class="rounded-md p-3 text-sm"
          :class="
            healthy
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
          "
        >
          {{ healthy ? t('admin.system.all_ok') : t('admin.system.some_down') }}
          · {{ new Date(status.checkedAt).toLocaleTimeString() }}
        </p>

        <div class="grid gap-3 sm:grid-cols-2">
          <Card v-for="c in status.checks" :key="c.name" class="gap-1 py-3">
            <CardContent class="flex items-start gap-3 px-4">
              <CircleCheck v-if="c.ok" class="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
              <CircleX v-else class="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div class="min-w-0 flex-1">
                <p class="flex items-center justify-between gap-2 font-medium">
                  {{ t(`admin.system.service.${c.name}`) }}
                  <span class="text-xs font-normal tabular-nums text-muted-foreground"
                    >{{ c.ms }} ms</span
                  >
                </p>
                <p
                  class="truncate text-xs"
                  :class="c.ok ? 'text-muted-foreground' : 'text-red-600 dark:text-red-400'"
                  :title="c.error ?? c.detail ?? ''"
                >
                  {{ c.ok ? (c.detail ?? 'OK') : c.error }}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card class="gap-2 py-4">
          <CardContent class="flex flex-col gap-3 px-4">
            <h3 class="text-sm font-semibold">{{ t('admin.system.queues') }}</h3>
            <p v-if="!status.queues.length" class="text-sm text-muted-foreground">-</p>
            <Table v-else>
              <TableHeader>
                <TableRow>
                  <TableHead>{{ t('admin.system.queue') }}</TableHead>
                  <TableHead class="text-right">{{ t('admin.system.waiting') }}</TableHead>
                  <TableHead class="text-right">{{ t('admin.system.workers') }}</TableHead>
                  <TableHead class="text-right">{{ t('admin.system.dead') }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="q in status.queues" :key="q.queue">
                  <TableCell class="font-mono text-xs">{{ q.queue }}</TableCell>
                  <TableCell
                    class="text-right tabular-nums"
                    :class="q.messages > 100 ? 'text-amber-600 dark:text-amber-400' : ''"
                    >{{ q.messages.toLocaleString() }}</TableCell
                  >
                  <TableCell
                    class="text-right tabular-nums"
                    :class="q.consumers === 0 ? 'text-red-600 dark:text-red-400' : ''"
                    >{{ q.consumers }}</TableCell
                  >
                  <TableCell
                    class="text-right tabular-nums"
                    :class="q.dead > 0 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'"
                    >{{ q.dead.toLocaleString() }}</TableCell
                  >
                </TableRow>
              </TableBody>
            </Table>
            <p class="text-xs text-muted-foreground">{{ t('admin.system.queues_help') }}</p>
          </CardContent>
        </Card>

        <div class="grid gap-3 sm:grid-cols-3">
          <Card class="gap-1 py-3">
            <CardContent class="px-4">
              <p class="text-xs text-muted-foreground">{{ t('admin.system.campaigns') }}</p>
              <p class="text-lg font-semibold tabular-nums">
                {{ status.campaigns.running }} / {{ status.campaigns.paused }}
              </p>
              <p class="text-xs text-muted-foreground">{{ t('admin.system.running_paused') }}</p>
            </CardContent>
          </Card>
          <Card class="gap-1 py-3">
            <CardContent class="px-4">
              <p class="text-xs text-muted-foreground">{{ t('admin.system.sending_now') }}</p>
              <p class="text-lg font-semibold tabular-nums">{{ status.sending }}</p>
            </CardContent>
          </Card>
          <Card class="gap-1 py-3">
            <CardContent class="px-4">
              <p class="text-xs text-muted-foreground">{{ t('admin.system.web_process') }}</p>
              <p class="text-lg font-semibold tabular-nums">{{ status.process.memoryMb }} MB</p>
              <p class="text-xs text-muted-foreground">
                {{ status.process.node }} · {{ uptime(status.process.uptime) }}
              </p>
            </CardContent>
          </Card>
        </div>
      </template>
      <div v-else-if="loading" class="flex justify-center py-10"><Spinner /></div>
    </div>
  </App>
</template>
