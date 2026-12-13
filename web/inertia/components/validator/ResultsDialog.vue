<script setup lang="ts">
import { Copy, Download, UserPlus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { api, type ApiError } from '~/composables/useApi'
import type { ResultRow, ValidationRun } from './types'

const props = defineProps<{
  run: ValidationRun | null
  groups: { id: string; name: string }[]
}>()
const open = defineModel<boolean>('open', { default: false })
const { t } = useTrans()

const filter = ref<'all' | 'active' | 'inactive' | 'error' | 'pending'>('active')
const rows = ref<ResultRow[]>([])
const meta = ref({ total: 0, page: 1, lastPage: 1, perPage: 100 })
const loading = ref(false)
const saveGroupId = ref('')
const saving = ref(false)

const base = computed(() => (props.run ? `/app/tools/validator/runs/${props.run.id}` : ''))

async function load(page = 1) {
  if (!props.run) return
  loading.value = true
  try {
    const qs = new URLSearchParams({ page: String(page) })
    if (filter.value !== 'all') qs.set('status', filter.value)
    const res = await api.get<{ data: ResultRow[]; meta: typeof meta.value }>(
      `${base.value}/results?${qs}`
    )
    rows.value = res.data
    meta.value = res.meta
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    loading.value = false
  }
}

watch(
  () => [open.value, props.run?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return
    filter.value = 'active'
    saveGroupId.value = ''
    load()
  }
)
watch(filter, () => load())
// Refresh the list as the run progresses (at most every few seconds).
let lastRefresh = 0
watch(
  () => props.run?.processed,
  () => {
    if (!open.value || Date.now() - lastRefresh < 3000) return
    lastRefresh = Date.now()
    load(meta.value.page)
  }
)

const exportStatus = computed(() => (filter.value === 'pending' ? 'all' : filter.value))

async function copy() {
  const res = await fetch(`${base.value}/export?status=${exportStatus.value}`, {
    credentials: 'same-origin',
  })
  const text = await res.text()
  if (!text.trim()) return toast.info(t('validator.nothing_to_copy'))
  await navigator.clipboard.writeText(text)
  toast.success(t('validator.copied', { count: text.trim().split('\n').length }))
}

function download() {
  window.location.href = `${base.value}/export?status=${exportStatus.value}&download=1`
}

async function saveActive() {
  saving.value = true
  try {
    const res = await api.post<{ created: number }>(`${base.value}/save-active`, {
      groupId: saveGroupId.value || undefined,
    })
    toast.success(t('validator.saved_active', { count: res.created }))
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    saving.value = false
  }
}

const tabs = computed(() => {
  const r = props.run
  return [
    { key: 'active', count: r?.activeCount ?? 0 },
    { key: 'inactive', count: r?.inactiveCount ?? 0 },
    { key: 'error', count: r?.errorCount ?? 0 },
    { key: 'pending', count: r ? r.total - r.processed : 0 },
    { key: 'all', count: r?.total ?? 0 },
  ] as const
})

const statusClass: Record<string, string> = {
  active: 'text-emerald-600 dark:text-emerald-400',
  inactive: 'text-red-600 dark:text-red-400',
  error: 'text-amber-600 dark:text-amber-400',
  pending: 'text-muted-foreground',
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[90vh] flex-col sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{{ t('validator.results_title') }}</DialogTitle>
        <DialogDescription v-if="run">
          {{ t(`validator.mode.${run.mode}`) }} · {{ run.total.toLocaleString() }}
          {{ t('validator.numbers') }}
        </DialogDescription>
      </DialogHeader>

      <div class="flex flex-wrap gap-1">
        <Button
          v-for="tab in tabs"
          :key="tab.key"
          size="sm"
          :variant="filter === tab.key ? 'default' : 'outline'"
          @click="filter = tab.key"
        >
          {{ t(`validator.result.${tab.key}`) }}
          <span class="tabular-nums opacity-70">{{ tab.count.toLocaleString() }}</span>
        </Button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" @click="copy"
          ><Copy class="h-4 w-4" /> {{ t('common.copy') }}</Button
        >
        <Button size="sm" variant="outline" @click="download">
          <Download class="h-4 w-4" /> {{ t('validator.export_txt') }}
        </Button>
        <template v-if="run?.mode === 'manual' && filter === 'active'">
          <NativeSelect v-model="saveGroupId" class="h-8 w-44">
            <NativeSelectOption value="">{{ t('contacts.import.no_group') }}</NativeSelectOption>
            <NativeSelectOption v-for="g in groups" :key="g.id" :value="g.id">{{
              g.name
            }}</NativeSelectOption>
          </NativeSelect>
          <Button size="sm" :disabled="saving || !run?.activeCount" @click="saveActive">
            <Spinner v-if="saving" /><UserPlus v-else class="h-4 w-4" />
            {{ t('validator.save_active') }}
          </Button>
        </template>
      </div>

      <div
        class="min-h-0 flex-1 overflow-y-auto rounded-lg border"
        :class="loading ? 'opacity-60' : ''"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{{ t('contacts.field.phone') }}</TableHead>
              <TableHead>{{ t('contacts.field.name') }}</TableHead>
              <TableHead>{{ t('contacts.field.status') }}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="r in rows" :key="r.phone">
              <TableCell class="font-mono text-sm tabular-nums">{{ r.phone }}</TableCell>
              <TableCell class="max-w-40 truncate">{{ r.name ?? '-' }}</TableCell>
              <TableCell class="text-sm font-medium" :class="statusClass[r.status]">
                {{ t(`validator.result.${r.status}`) }}
              </TableCell>
            </TableRow>
            <TableRow v-if="!rows.length && !loading">
              <TableCell :colspan="3" class="h-24 text-center text-muted-foreground">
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
        <span>{{ meta.page }} / {{ meta.lastPage }}</span>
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
    </DialogContent>
  </Dialog>
</template>
