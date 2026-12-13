<script setup lang="ts">
import { ArrowLeft, Search, X } from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import { toast } from 'vue-sonner'
import MetaHead from '@/components/MetaHead.vue'
import { api, type ApiError } from '~/composables/useApi'

type Row = {
  id: string
  action: string
  subjectType: string | null
  subjectId: string | null
  subjectLabel: string | null
  ip: string | null
  userAgent: string | null
  meta: Record<string, unknown>
  createdAt: string
  actorEmail: string | null
  actorName: string | null
  impersonatorEmail: string | null
}

defineProps<{ actions: string[] }>()
const { t, currentLocale } = useTrans()

const filters = reactive({ q: '', action: '', from: '', to: '' })
const rows = ref<Row[]>([])
const meta = ref({ total: 0, page: 1, lastPage: 1 })
const loading = ref(false)
const selected = ref<Row | null>(null)

async function load(page = 1) {
  loading.value = true
  try {
    const qs = new URLSearchParams({ page: String(page) })
    for (const [k, v] of Object.entries(filters)) if (v) qs.set(k, v)
    const res = await api.get<{ data: Row[]; meta: typeof meta.value }>(
      `/app/admin/audit-logs/list?${qs}`
    )
    rows.value = res.data
    meta.value = res.meta
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    loading.value = false
  }
}
onMounted(() => load())
let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => filters.q,
  () => {
    clearTimeout(timer)
    timer = setTimeout(() => load(), 300)
  }
)
watch(
  () => [filters.action, filters.from, filters.to],
  () => load()
)

const hasFilters = computed(() => Object.values(filters).some(Boolean))
const actionLabel = (a: string) => {
  const key = `audit.action.${a}`
  const label = t(key)
  return label === key ? a : label
}
const tone = (a: string) =>
  a.includes('failed') || a.includes('blocked') || a.endsWith('deleted') || a.endsWith('removed')
    ? 'text-red-600 dark:text-red-400'
    : a.startsWith('admin.')
      ? 'text-amber-700 dark:text-amber-400'
      : ''
const fmt = (v: string) =>
  new Date(v).toLocaleString(currentLocale.value, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
</script>

<template>
  <MetaHead :title="t('admin.audit_logs')" />
  <App>
    <div class="flex flex-col gap-5">
      <div>
        <Link
          href="/app/admin"
          class="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft class="h-4 w-4" /> {{ t('admin.title') }}
        </Link>
        <h2 class="text-2xl font-bold sm:text-3xl">{{ t('admin.audit_logs') }}</h2>
        <p class="text-muted-foreground">{{ t('admin.audit.description') }}</p>
      </div>

      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div class="relative sm:col-span-2 lg:col-span-1">
          <Search class="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
          <Input v-model="filters.q" class="pl-8" :placeholder="t('admin.audit.search')" />
        </div>
        <NativeSelect v-model="filters.action">
          <NativeSelectOption value="">{{ t('admin.audit.all_actions') }}</NativeSelectOption>
          <NativeSelectOption v-for="a in actions" :key="a" :value="a">{{
            actionLabel(a)
          }}</NativeSelectOption>
        </NativeSelect>
        <Input v-model="filters.from" type="date" :aria-label="t('history.from')" />
        <Input v-model="filters.to" type="date" :aria-label="t('history.to')" />
      </div>
      <div class="flex items-center justify-between text-xs text-muted-foreground">
        <span>{{ t('admin.audit.found', { count: meta.total.toLocaleString() }) }}</span>
        <Button
          v-if="hasFilters"
          size="sm"
          variant="ghost"
          @click="Object.assign(filters, { q: '', action: '', from: '', to: '' })"
        >
          <X class="h-4 w-4" /> {{ t('history.clear') }}
        </Button>
      </div>

      <div class="overflow-x-auto rounded-lg border" :class="loading ? 'opacity-60' : ''">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{{ t('admin.audit.time') }}</TableHead>
              <TableHead>{{ t('admin.audit.actor') }}</TableHead>
              <TableHead>{{ t('admin.audit.action') }}</TableHead>
              <TableHead class="hidden md:table-cell">{{ t('admin.audit.subject') }}</TableHead>
              <TableHead class="hidden lg:table-cell">IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="r in rows" :key="r.id" class="cursor-pointer" @click="selected = r">
              <TableCell class="text-xs whitespace-nowrap text-muted-foreground">{{
                fmt(r.createdAt)
              }}</TableCell>
              <TableCell>
                <p class="max-w-44 truncate text-sm">{{ r.actorEmail ?? '-' }}</p>
                <p
                  v-if="r.impersonatorEmail"
                  class="max-w-44 truncate text-xs text-amber-700 dark:text-amber-400"
                >
                  {{ t('admin.audit.via', { email: r.impersonatorEmail }) }}
                </p>
              </TableCell>
              <TableCell class="text-sm" :class="tone(r.action)">{{
                actionLabel(r.action)
              }}</TableCell>
              <TableCell class="hidden max-w-56 truncate text-sm md:table-cell">{{
                r.subjectLabel ?? '-'
              }}</TableCell>
              <TableCell class="hidden font-mono text-xs lg:table-cell">{{
                r.ip ?? '-'
              }}</TableCell>
            </TableRow>
            <TableRow v-if="!rows.length && !loading">
              <TableCell :colspan="5" class="h-24 text-center text-muted-foreground">{{
                t('validator.no_results')
              }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div
        v-if="meta.lastPage > 1"
        class="flex items-center justify-between text-sm text-muted-foreground"
      >
        <span>{{ meta.page }} / {{ meta.lastPage }}</span>
        <div class="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            :disabled="meta.page <= 1"
            @click="load(meta.page - 1)"
            >{{ t('common.back') }}</Button
          >
          <Button
            size="sm"
            variant="outline"
            :disabled="meta.page >= meta.lastPage"
            @click="load(meta.page + 1)"
            >{{ t('common.next') }}</Button
          >
        </div>
      </div>
    </div>

    <Dialog :open="!!selected" @update:open="(v) => !v && (selected = null)">
      <DialogContent v-if="selected" class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ actionLabel(selected.action) }}</DialogTitle>
          <DialogDescription
            >{{ fmt(selected.createdAt) }} ·
            <code class="text-xs">{{ selected.action }}</code></DialogDescription
          >
        </DialogHeader>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt class="text-muted-foreground">{{ t('admin.audit.actor') }}</dt>
          <dd class="break-all">{{ selected.actorEmail ?? '-' }}</dd>
          <template v-if="selected.impersonatorEmail">
            <dt class="text-muted-foreground">{{ t('admin.audit.impersonator') }}</dt>
            <dd class="break-all">{{ selected.impersonatorEmail }}</dd>
          </template>
          <dt class="text-muted-foreground">{{ t('admin.audit.subject') }}</dt>
          <dd class="break-all">
            {{ selected.subjectLabel ?? '-' }}
            <span v-if="selected.subjectType" class="text-xs text-muted-foreground"
              >({{ selected.subjectType }})</span
            >
          </dd>
          <dt class="text-muted-foreground">IP</dt>
          <dd class="font-mono text-xs">{{ selected.ip ?? '-' }}</dd>
          <dt class="text-muted-foreground">{{ t('admin.audit.browser') }}</dt>
          <dd class="text-xs break-all">{{ selected.userAgent ?? '-' }}</dd>
        </dl>
        <pre
          v-if="Object.keys(selected.meta ?? {}).length"
          class="max-h-64 overflow-auto rounded-md bg-muted/50 p-3 text-xs"
          >{{ JSON.stringify(selected.meta, null, 2) }}</pre>
      </DialogContent>
    </Dialog>
  </App>
</template>
