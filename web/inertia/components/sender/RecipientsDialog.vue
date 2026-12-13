<script setup lang="ts">
import { Clock, Search } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { api, type ApiError } from '~/composables/useApi'
import type { Campaign, Recipient } from './types'
import { STATUS_CLASS } from './types'

const props = defineProps<{ campaign: Campaign | null }>()
const open = defineModel<boolean>('open', { default: false })
const { t } = useTrans()

const status = ref('')
const q = ref('')
const rows = ref<Recipient[]>([])
const counts = ref<Record<string, number>>({})
const meta = ref({ total: 0, page: 1, lastPage: 1, perPage: 50 })
const loading = ref(false)

async function load(page = 1) {
  if (!props.campaign) return
  loading.value = true
  try {
    const qs = new URLSearchParams({ page: String(page) })
    if (status.value) qs.set('status', status.value)
    if (q.value.trim()) qs.set('q', q.value.trim())
    const res = await api.get<{
      data: Recipient[]
      counts: Record<string, number>
      meta: typeof meta.value
    }>(`/app/sender/campaigns/${props.campaign.id}/recipients?${qs}`)
    rows.value = res.data
    counts.value = res.counts
    meta.value = res.meta
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    loading.value = false
  }
}

watch(
  () => [open.value, props.campaign?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return
    status.value = ''
    q.value = ''
    load()
  }
)
watch(status, () => load())
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(q, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => load(), 350)
})
// Follow progress while open (throttled).
let last = 0
watch(
  () =>
    props.campaign &&
    props.campaign.sentCount +
      props.campaign.failedCount +
      props.campaign.deliveredCount +
      props.campaign.readCount,
  () => {
    if (!open.value || Date.now() - last < 3000) return
    last = Date.now()
    load(meta.value.page)
  }
)

const time = (v: string | null) =>
  v
    ? new Date(v).toLocaleString([], {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-'

const waiting = computed(() => {
  const c = props.campaign
  if (!c?.pauseReason || !['running', 'paused'].includes(c.status)) return null
  const reason = t(`sender.reason.${c.pauseReason}`)
  if (c.status !== 'running' || !c.nextSendAt) return reason
  return `${reason} ${t('sender.recipients.resumes_at', { time: time(c.nextSendAt) })}`
})

const tabs = ['', 'pending', 'sent', 'delivered', 'read', 'failed', 'skipped']
const total = computed(() => Object.values(counts.value).reduce((a, b) => a + b, 0))
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[92vh] flex-col sm:max-w-4xl">
      <DialogHeader>
        <DialogTitle>{{ campaign?.name }}</DialogTitle>
        <DialogDescription>{{ t('sender.recipients.desc') }}</DialogDescription>
      </DialogHeader>

      <p
        v-if="waiting"
        class="flex items-start gap-1.5 rounded-md p-2 text-sm"
        :class="
          campaign?.status === 'paused'
            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
            : 'bg-muted text-muted-foreground'
        "
      >
        <Clock class="mt-0.5 h-4 w-4 shrink-0" /> {{ waiting }}
      </p>
      <div class="flex flex-wrap items-center gap-1">
        <Button
          v-for="tab in tabs"
          :key="tab"
          size="sm"
          :variant="status === tab ? 'default' : 'outline'"
          @click="status = tab"
        >
          {{ tab ? t(`sender.recipient.${tab}`) : t('validator.result.all') }}
          <span class="tabular-nums opacity-70">{{
            (tab ? (counts[tab] ?? 0) : total).toLocaleString()
          }}</span>
        </Button>
        <div class="relative ml-auto w-full sm:w-52">
          <Search class="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
          <Input v-model="q" class="pl-8" :placeholder="t('contacts.search')" />
        </div>
      </div>

      <div
        class="min-h-0 flex-1 overflow-y-auto rounded-lg border"
        :class="loading ? 'opacity-60' : ''"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{{ t('contacts.field.phone') }}</TableHead>
              <TableHead>{{ t('contacts.field.status') }}</TableHead>
              <TableHead class="hidden md:table-cell">{{
                t('sender.recipients.message')
              }}</TableHead>
              <TableHead class="hidden sm:table-cell">{{
                t('sender.recipients.device')
              }}</TableHead>
              <TableHead>{{ t('sender.recipients.time') }}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="r in rows" :key="r.id">
              <TableCell>
                <p class="font-mono text-sm tabular-nums">{{ r.phone }}</p>
                <p v-if="r.name" class="max-w-36 truncate text-xs text-muted-foreground">
                  {{ r.name }}
                </p>
              </TableCell>
              <TableCell>
                <span
                  class="rounded-md px-2 py-0.5 text-xs font-medium"
                  :class="STATUS_CLASS[r.status]"
                >
                  {{ t(`sender.recipient.${r.status}`) }}
                </span>
                <p
                  v-if="r.error && ['failed', 'skipped', 'pending'].includes(r.status)"
                  class="mt-1 text-xs text-muted-foreground"
                >
                  {{ t(`sender.error.${r.error}`) }}
                </p>
              </TableCell>
              <TableCell class="hidden max-w-64 md:table-cell">
                <p class="truncate text-sm" :title="r.message ?? ''">{{ r.message ?? '-' }}</p>
                <p v-if="r.template" class="truncate text-xs text-muted-foreground">
                  {{ r.template }}
                </p>
              </TableCell>
              <TableCell class="hidden text-sm sm:table-cell">{{ r.device ?? '-' }}</TableCell>
              <TableCell class="text-xs whitespace-nowrap text-muted-foreground">
                {{ time(r.readAt ?? r.deliveredAt ?? r.sentAt) }}
              </TableCell>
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
    </DialogContent>
  </Dialog>
</template>
