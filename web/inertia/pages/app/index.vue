<script setup lang="ts">
import {
  ArrowRight,
  BookUser,
  CheckCheck,
  Eye,
  Rocket,
  Send,
  Smartphone,
  XCircle,
} from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import { router } from '@inertiajs/vue3'
import MetaHead from '@/components/MetaHead.vue'
import { STATUS_CLASS } from '~/components/sender/types'
import { timeAgo } from '~/lib/time'
import { useRealtime } from '~/composables/useRealtime'

type Day = { day: string; sent: number; delivered: number; read: number; failed: number }

const props = defineProps<{
  days: number
  timezone: string
  daily: Day[]
  totals: { sent: number; delivered: number; read: number; failed: number }
  campaigns: {
    id: string
    name: string
    status: string
    total: number
    done: number
    pauseReason: string | null
  }[]
  contacts: { total: number; active: number; optedOut: number }
  devices: {
    id: string
    name: string
    type: string
    status: string
    phoneNumber: string | null
    sentToday: number
    dailyLimit: number
  }[]
  recent: {
    id: string
    phone: string
    name: string | null
    status: string
    error: string | null
    message: string | null
    updatedAt: string
    campaign: string | null
    device: string | null
  }[]
}>()

const { t, currentLocale } = useTrans()
const auth = useAuth()
const n = (v: number) => (v ?? 0).toLocaleString()
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-')

const cards = computed(() => [
  {
    key: 'sent',
    icon: Send,
    value: props.totals.sent,
    sub: null,
    tone: 'text-sky-600 dark:text-sky-400',
  },
  {
    key: 'delivered',
    icon: CheckCheck,
    value: props.totals.delivered,
    sub: t('dashboard.rate', { rate: pct(props.totals.delivered, props.totals.sent) }),
    tone: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    key: 'read',
    icon: Eye,
    value: props.totals.read,
    sub: t('dashboard.rate', { rate: pct(props.totals.read, props.totals.sent) }),
    tone: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    key: 'failed',
    icon: XCircle,
    value: props.totals.failed,
    sub: null,
    tone: 'text-red-600 dark:text-red-400',
  },
])

// --- chart (plain SVG, grouped bars per day) ---------------------------------------
const SERIES = [
  { key: 'sent', class: 'fill-sky-500' },
  { key: 'delivered', class: 'fill-emerald-500' },
  { key: 'read', class: 'fill-emerald-700 dark:fill-emerald-300' },
  { key: 'failed', class: 'fill-red-500' },
] as const
const W = 720
const H = 220
const PAD = { l: 36, r: 8, t: 10, b: 24 }
const max = computed(() => {
  const m = Math.max(1, ...props.daily.flatMap((d) => SERIES.map((s) => d[s.key])))
  const step = 10 ** Math.floor(Math.log10(m))
  return Math.ceil(m / step) * step
})
const ticks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max.value * f)))
const slot = computed(() => (W - PAD.l - PAD.r) / Math.max(1, props.daily.length))
const barW = computed(() => Math.max(2, Math.min(14, (slot.value * 0.8) / SERIES.length)))
const y = (v: number) => PAD.t + (H - PAD.t - PAD.b) * (1 - v / max.value)
const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(currentLocale.value, {
    day: 'numeric',
    month: 'short',
  })
const labelEvery = computed(() => (props.daily.length > 14 ? 5 : props.daily.length > 7 ? 2 : 1))
const hover = ref<Day | null>(null)

function setDays(days: number) {
  router.get(
    '/app',
    { days },
    { preserveScroll: true, preserveState: true, only: ['days', 'daily', 'totals'] }
  )
}

// Refresh numbers while campaigns run (throttled).
let stop: (() => void) | undefined
let last = 0
let pending: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  stop = useRealtime().onPersonal((data) => {
    if (data?.type !== 'campaign.updated') return
    clearTimeout(pending)
    const wait = Math.max(0, 10_000 - (Date.now() - last))
    pending = setTimeout(() => {
      last = Date.now()
      router.reload({ only: ['daily', 'totals', 'campaigns', 'devices', 'recent'] })
    }, wait)
  })
})
onBeforeUnmount(() => {
  stop?.()
  clearTimeout(pending)
})

const connected = computed(() => props.devices.filter((d) => d.status === 'connected').length)
</script>

<template>
  <MetaHead :title="t('dashboard.title')" />
  <App>
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-2xl font-bold sm:text-3xl">
            {{ t('dashboard.hello', { name: auth.user.value?.fullName ?? '' }) }}
          </h2>
          <p class="text-muted-foreground">{{ t('dashboard.description') }}</p>
        </div>
        <Button as-child>
          <Link href="/app/sender"><Rocket class="h-4 w-4" /> {{ t('sender.run.button') }}</Link>
        </Button>
      </div>

      <!-- stat cards -->
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-semibold">{{ t('dashboard.last_days', { days }) }}</h3>
        <div class="flex gap-1">
          <Button
            v-for="d in [7, 14, 30]"
            :key="d"
            size="sm"
            :variant="days === d ? 'default' : 'outline'"
            @click="setDays(d)"
          >
            {{ t('dashboard.days', { days: d }) }}
          </Button>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card v-for="c in cards" :key="c.key" class="gap-1 py-4">
          <CardContent class="flex flex-col gap-1 px-4">
            <div class="flex items-center justify-between text-sm text-muted-foreground">
              {{ t(`sender.count.${c.key}`) }}
              <component :is="c.icon" class="h-4 w-4" :class="c.tone" />
            </div>
            <p class="text-2xl font-bold tabular-nums">{{ n(c.value) }}</p>
            <p class="h-4 text-xs text-muted-foreground">{{ c.sub }}</p>
          </CardContent>
        </Card>
      </div>

      <!-- chart -->
      <Card class="gap-2 py-4">
        <CardContent class="flex flex-col gap-3 px-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold">{{ t('dashboard.per_day') }}</h3>
            <div class="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span v-for="s in SERIES" :key="s.key" class="flex items-center gap-1">
                <svg width="10" height="10">
                  <rect width="10" height="10" rx="2" :class="s.class" />
                </svg>
                {{ t(`sender.count.${s.key}`) }}
              </span>
            </div>
          </div>
          <div class="relative">
            <svg
              :viewBox="`0 0 ${W} ${H}`"
              class="h-auto w-full"
              role="img"
              :aria-label="t('dashboard.per_day')"
            >
              <g v-for="tick in ticks" :key="tick">
                <line
                  :x1="PAD.l"
                  :x2="W - PAD.r"
                  :y1="y(tick)"
                  :y2="y(tick)"
                  class="stroke-border"
                  stroke-dasharray="3 3"
                />
                <text
                  :x="PAD.l - 6"
                  :y="y(tick) + 4"
                  text-anchor="end"
                  class="fill-muted-foreground text-[10px]"
                >
                  {{ tick.toLocaleString() }}
                </text>
              </g>
              <g
                v-for="(d, i) in daily"
                :key="d.day"
                @mouseenter="hover = d"
                @mouseleave="hover = null"
              >
                <rect
                  :x="PAD.l + i * slot"
                  :y="PAD.t"
                  :width="slot"
                  :height="H - PAD.t - PAD.b"
                  class="fill-transparent"
                  :class="hover?.day === d.day ? 'fill-muted/60' : ''"
                />
                <rect
                  v-for="(s, j) in SERIES"
                  :key="s.key"
                  :x="PAD.l + i * slot + slot / 2 - (barW * SERIES.length) / 2 + j * barW"
                  :y="y(d[s.key])"
                  :width="barW - 1"
                  :height="Math.max(0, H - PAD.b - y(d[s.key]))"
                  rx="1.5"
                  :class="s.class"
                />
                <text
                  v-if="i % labelEvery === 0"
                  :x="PAD.l + i * slot + slot / 2"
                  :y="H - 6"
                  text-anchor="middle"
                  class="fill-muted-foreground text-[10px]"
                >
                  {{ dayLabel(d.day) }}
                </text>
              </g>
            </svg>
            <div
              v-if="hover"
              class="pointer-events-none absolute top-0 right-0 rounded-md border bg-popover p-2 text-xs shadow-sm"
            >
              <p class="mb-1 font-medium">{{ dayLabel(hover.day) }}</p>
              <p v-for="s in SERIES" :key="s.key" class="flex justify-between gap-4">
                <span class="text-muted-foreground">{{ t(`sender.count.${s.key}`) }}</span>
                <span class="tabular-nums">{{ n(hover[s.key]) }}</span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div class="grid gap-4 lg:grid-cols-2">
        <!-- devices -->
        <Card class="gap-2 py-4">
          <CardContent class="flex flex-col gap-3 px-4">
            <div class="flex items-center justify-between">
              <h3 class="flex items-center gap-2 text-sm font-semibold">
                <Smartphone class="h-4 w-4" />
                {{ t('dashboard.devices', { connected, total: devices.length }) }}
              </h3>
              <Link href="/app/devices" class="text-xs text-muted-foreground hover:text-foreground">
                {{ t('dashboard.manage') }}
              </Link>
            </div>
            <p v-if="!devices.length" class="text-sm text-muted-foreground">
              {{ t('sender.run.no_devices') }}
            </p>
            <div v-for="d in devices" :key="d.id" class="flex items-center gap-3">
              <span
                class="h-2 w-2 shrink-0 rounded-full"
                :class="d.status === 'connected' ? 'bg-emerald-500' : 'bg-muted-foreground/40'"
              />
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm">{{ d.name }}</p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ d.type === 'whatsapp_meta' ? 'Meta WABA' : 'WAHA' }} ·
                  {{ t(`devices.status.${d.status}`) }}
                </p>
              </div>
              <div class="w-28 shrink-0">
                <Progress
                  :model-value="Math.min(100, (d.sentToday / Math.max(1, d.dailyLimit)) * 100)"
                  class="h-1.5"
                />
                <p class="mt-1 text-right text-xs tabular-nums text-muted-foreground">
                  {{ t('dashboard.today', { sent: n(d.sentToday), limit: n(d.dailyLimit) }) }}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- campaigns + contacts -->
        <Card class="gap-2 py-4">
          <CardContent class="flex flex-col gap-3 px-4">
            <div class="flex items-center justify-between">
              <h3 class="flex items-center gap-2 text-sm font-semibold">
                <Send class="h-4 w-4" /> {{ t('dashboard.campaigns', { count: campaigns.length }) }}
              </h3>
              <Link href="/app/sender" class="text-xs text-muted-foreground hover:text-foreground">
                {{ t('dashboard.manage') }}
              </Link>
            </div>
            <p v-if="!campaigns.length" class="text-sm text-muted-foreground">
              {{ t('sender.empty_title') }}
            </p>
            <div v-for="c in campaigns.slice(0, 4)" :key="c.id" class="flex flex-col gap-1">
              <div class="flex items-center justify-between gap-2 text-sm">
                <span class="truncate">{{ c.name }}</span>
                <span
                  class="shrink-0 rounded-md px-2 py-0.5 text-xs"
                  :class="STATUS_CLASS[c.status]"
                >
                  {{ t(`sender.status.${c.status}`) }}
                </span>
              </div>
              <Progress :model-value="c.total ? (c.done / c.total) * 100 : 0" class="h-1.5" />
              <p class="text-xs tabular-nums text-muted-foreground">
                {{ n(c.done) }} / {{ n(c.total) }}
                <template v-if="c.pauseReason">
                  · {{ t(`sender.reason.${c.pauseReason}`) }}</template
                >
              </p>
            </div>
            <Separator />
            <div class="flex items-center gap-3 text-sm">
              <BookUser class="h-4 w-4 text-muted-foreground" />
              <span class="flex-1">{{
                t('dashboard.contacts', { count: n(contacts.total) })
              }}</span>
              <span class="text-xs text-muted-foreground">
                {{
                  t('dashboard.contacts_detail', {
                    active: n(contacts.active),
                    optedOut: n(contacts.optedOut),
                  })
                }}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <!-- recent history -->
      <Card class="gap-2 py-4">
        <CardContent class="flex flex-col gap-3 px-4">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-semibold">{{ t('dashboard.recent') }}</h3>
            <Link
              href="/app/history"
              class="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {{ t('dashboard.see_all') }} <ArrowRight class="h-3 w-3" />
            </Link>
          </div>
          <p v-if="!recent.length" class="text-sm text-muted-foreground">
            {{ t('dashboard.no_history') }}
          </p>
          <div
            v-for="r in recent"
            :key="r.id"
            class="flex items-center gap-3 border-b pb-2 last:border-0 last:pb-0"
          >
            <div class="min-w-0 flex-1">
              <p class="flex items-center gap-2 text-sm">
                <span class="font-mono tabular-nums">{{ r.phone }}</span>
                <span v-if="r.name" class="truncate text-xs text-muted-foreground">{{
                  r.name
                }}</span>
              </p>
              <p class="truncate text-xs text-muted-foreground">{{ r.message ?? '-' }}</p>
            </div>
            <div class="shrink-0 text-right">
              <span class="rounded-md px-2 py-0.5 text-xs" :class="STATUS_CLASS[r.status]">
                {{ t(`sender.recipient.${r.status}`) }}
              </span>
              <p class="mt-1 text-xs text-muted-foreground">
                {{ timeAgo(r.updatedAt, currentLocale) }}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </App>
</template>
