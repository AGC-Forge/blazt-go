<script setup lang="ts">
import { Download, Search, X } from '@lucide/vue'
import { toast } from 'vue-sonner'
import MetaHead from '@/components/MetaHead.vue'
import { STATUS_CLASS } from '~/components/sender/types'
import { api, type ApiError } from '~/composables/useApi'

type Row = {
  id: string
  campaignId: string
  campaign: string | null
  device: string | null
  phone: string
  name: string | null
  message: string | null
  template: string | null
  status: string
  error: string | null
  updatedAt: string
  sentAt: string | null
  deliveredAt: string | null
  readAt: string | null
}
type Option = { id: string; name: string }

const props = defineProps<{ campaigns: Option[]; devices: Option[]; timezone: string }>()
const { t } = useTrans()

const STATUSES = ['sent', 'delivered', 'read', 'failed', 'skipped', 'pending']
const filters = reactive({ q: '', status: '', campaignId: '', channelId: '', from: '', to: '' })
const rows = ref<Row[]>([])
const meta = ref({ total: 0, page: 1, lastPage: 1, perPage: 50 })
const counts = ref<Record<string, number> | null>(null)
const engine = ref<'typesense' | 'postgres' | null>(null)
const tookMs = ref(0)
const loading = ref(false)
const selected = ref<Row | null>(null)

function params(page?: number) {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) if (value) qs.set(key, value)
  if (page) qs.set('page', String(page))
  return qs
}

let seq = 0
async function load(page = 1) {
  const mine = ++seq
  loading.value = true
  const started = performance.now()
  try {
    const res = await api.get<{
      engine: 'typesense' | 'postgres'
      data: Row[]
      meta: typeof meta.value
      counts: Record<string, number> | null
    }>(`/app/history/search?${params(page)}`)
    if (mine !== seq) return
    rows.value = res.data
    meta.value = res.meta
    engine.value = res.engine
    if (res.counts) counts.value = res.counts
    else if (!filters.status) counts.value = null
    tookMs.value = Math.round(performance.now() - started)
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    if (mine === seq) loading.value = false
  }
}

onMounted(() => load())
let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => filters.q,
  () => {
    clearTimeout(timer)
    timer = setTimeout(() => load(), 250)
  }
)
watch(
  () => [filters.status, filters.campaignId, filters.channelId, filters.from, filters.to],
  () => load()
)

const hasFilters = computed(() => Object.values(filters).some(Boolean))
function clear() {
  Object.assign(filters, { q: '', status: '', campaignId: '', channelId: '', from: '', to: '' })
}

const exportUrl = computed(() => `/app/history/export?${params()}`)

const fmt = (v: string | null) =>
  v
    ? new Date(v).toLocaleString([], {
        day: '2-digit',
        month: 'short',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: props.timezone,
      })
    : '-'
const total = computed(() =>
  counts.value ? Object.values(counts.value).reduce((a, b) => a + b, 0) : null
)
</script>

<template>
  <MetaHead :title="t('history.title')" :description="t('history.description')" />
  <App>
    <div class="flex flex-col gap-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('history.title') }}</h2>
          <p class="text-muted-foreground">{{ t('history.description') }}</p>
        </div>
        <Button as="a" :href="exportUrl" variant="outline" :disabled="!meta.total">
          <Download class="h-4 w-4" /> {{ t('history.export') }}
        </Button>
      </div>

      <div class="flex flex-col gap-3">
        <div class="relative">
          <Search class="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
          <Input v-model="filters.q" class="pl-8" :placeholder="t('history.search')" />
        </div>
        <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <NativeSelect v-model="filters.campaignId" :aria-label="t('history.campaign')">
            <NativeSelectOption value="">{{ t('history.all_campaigns') }}</NativeSelectOption>
            <NativeSelectOption v-for="c in campaigns" :key="c.id" :value="c.id">{{
              c.name
            }}</NativeSelectOption>
          </NativeSelect>
          <NativeSelect v-model="filters.channelId" :aria-label="t('history.device')">
            <NativeSelectOption value="">{{ t('history.all_devices') }}</NativeSelectOption>
            <NativeSelectOption v-for="d in devices" :key="d.id" :value="d.id">{{
              d.name
            }}</NativeSelectOption>
          </NativeSelect>
          <Input v-model="filters.from" type="date" :aria-label="t('history.from')" />
          <Input v-model="filters.to" type="date" :aria-label="t('history.to')" />
        </div>
        <div class="flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            :variant="filters.status === '' ? 'default' : 'outline'"
            @click="filters.status = ''"
          >
            {{ t('validator.result.all') }}
            <span v-if="total !== null" class="tabular-nums opacity-70">{{
              total.toLocaleString()
            }}</span>
          </Button>
          <Button
            v-for="s in STATUSES"
            :key="s"
            size="sm"
            :variant="filters.status === s ? 'default' : 'outline'"
            @click="filters.status = s"
          >
            {{ t(`sender.recipient.${s}`) }}
            <span v-if="counts" class="tabular-nums opacity-70">{{
              (counts[s] ?? 0).toLocaleString()
            }}</span>
          </Button>
          <Button v-if="hasFilters" size="sm" variant="ghost" @click="clear">
            <X class="h-4 w-4" /> {{ t('history.clear') }}
          </Button>
        </div>
      </div>

      <p class="text-xs text-muted-foreground">
        {{ t('history.found', { count: meta.total.toLocaleString(), ms: tookMs }) }}
        <span v-if="engine === 'postgres'"> · {{ t('history.fallback') }}</span>
      </p>

      <div class="overflow-x-auto rounded-lg border" :class="loading ? 'opacity-60' : ''">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{{ t('contacts.field.phone') }}</TableHead>
              <TableHead>{{ t('contacts.field.status') }}</TableHead>
              <TableHead class="hidden md:table-cell">{{
                t('sender.recipients.message')
              }}</TableHead>
              <TableHead class="hidden lg:table-cell">{{ t('history.campaign') }}</TableHead>
              <TableHead>{{ t('sender.recipients.time') }}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="r in rows" :key="r.id" class="cursor-pointer" @click="selected = r">
              <TableCell>
                <p class="font-mono text-sm tabular-nums">{{ r.phone }}</p>
                <p v-if="r.name" class="max-w-36 truncate text-xs text-muted-foreground">
                  {{ r.name }}
                </p>
              </TableCell>
              <TableCell>
                <span
                  class="rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap"
                  :class="STATUS_CLASS[r.status]"
                >
                  {{ t(`sender.recipient.${r.status}`) }}
                </span>
              </TableCell>
              <TableCell class="hidden max-w-72 md:table-cell">
                <p class="truncate text-sm">{{ r.message ?? '-' }}</p>
                <p
                  v-if="r.error && ['failed', 'skipped'].includes(r.status)"
                  class="text-xs text-muted-foreground"
                >
                  {{ t(`sender.error.${r.error}`) }}
                </p>
              </TableCell>
              <TableCell class="hidden lg:table-cell">
                <p class="max-w-40 truncate text-sm">{{ r.campaign ?? '-' }}</p>
                <p class="max-w-40 truncate text-xs text-muted-foreground">{{ r.device ?? '-' }}</p>
              </TableCell>
              <TableCell class="text-xs whitespace-nowrap text-muted-foreground">
                {{ fmt(r.updatedAt) }}
              </TableCell>
            </TableRow>
            <TableRow v-if="!rows.length && !loading">
              <TableCell :colspan="5" class="h-24 text-center text-muted-foreground">
                {{ t('validator.no_results') }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div
        v-if="meta.lastPage > 1"
        class="flex items-center justify-between text-sm text-muted-foreground"
      >
        <span>{{ meta.page.toLocaleString() }} / {{ meta.lastPage.toLocaleString() }}</span>
        <div class="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            :disabled="meta.page <= 1"
            @click="load(meta.page - 1)"
          >
            {{ t('common.back') }}
          </Button>
          <Button
            size="sm"
            variant="outline"
            :disabled="meta.page >= meta.lastPage"
            @click="load(meta.page + 1)"
          >
            {{ t('common.next') }}
          </Button>
        </div>
      </div>
    </div>

    <Dialog :open="!!selected" @update:open="(v) => !v && (selected = null)">
      <DialogContent v-if="selected" class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle class="font-mono">{{ selected.phone }}</DialogTitle>
          <DialogDescription>{{ selected.name ?? '' }}</DialogDescription>
        </DialogHeader>
        <div class="flex flex-col gap-3 text-sm">
          <div class="flex items-center gap-2">
            <span
              class="rounded-md px-2 py-0.5 text-xs font-medium"
              :class="STATUS_CLASS[selected.status]"
            >
              {{ t(`sender.recipient.${selected.status}`) }}
            </span>
            <span v-if="selected.error" class="text-xs text-muted-foreground">
              {{ t(`sender.error.${selected.error}`) }}
            </span>
          </div>
          <p class="rounded-md bg-muted/50 p-3 whitespace-pre-wrap">
            {{ selected.message ?? '-' }}
          </p>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
            <dt class="text-muted-foreground">{{ t('history.campaign') }}</dt>
            <dd>{{ selected.campaign ?? '-' }}</dd>
            <dt class="text-muted-foreground">{{ t('history.device') }}</dt>
            <dd>{{ selected.device ?? '-' }}</dd>
            <dt class="text-muted-foreground">{{ t('history.template') }}</dt>
            <dd>{{ selected.template ?? '-' }}</dd>
            <dt class="text-muted-foreground">{{ t('sender.count.sent') }}</dt>
            <dd>{{ fmt(selected.sentAt) }}</dd>
            <dt class="text-muted-foreground">{{ t('sender.count.delivered') }}</dt>
            <dd>{{ fmt(selected.deliveredAt) }}</dd>
            <dt class="text-muted-foreground">{{ t('sender.count.read') }}</dt>
            <dd>{{ fmt(selected.readAt) }}</dd>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  </App>
</template>
