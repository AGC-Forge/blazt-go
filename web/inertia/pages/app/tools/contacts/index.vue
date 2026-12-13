<script setup lang="ts">
import {
  ArrowLeft,
  EllipsisVertical,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Link } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'
import ContactDialog from '~/components/contacts/ContactDialog.vue'
import GroupDialog from '~/components/contacts/GroupDialog.vue'
import ImportDialog from '~/components/contacts/ImportDialog.vue'
import ImportProgress from '~/components/contacts/ImportProgress.vue'
import WaStatusBadge from '~/components/contacts/WaStatusBadge.vue'
import { countryName, countryOptions } from '~/components/contacts/countries'
import CountryFlag from '~/components/CountryFlag.vue'
import CountrySelect from '~/components/CountrySelect.vue'
import type {
  ContactFilters,
  ContactGroup,
  ContactImport,
  ContactRow,
  ContactStats,
} from '~/components/contacts/types'
import { api, type ApiError } from '~/composables/useApi'
import { useAlert } from '~/composables/useAlert'
import { useRealtime } from '~/composables/useRealtime'
import { timeAgo } from '~/lib/time'

const props = defineProps<{
  contacts: {
    data: ContactRow[]
    meta: { total: number; page: number; perPage: number; lastPage: number }
  }
  filters: ContactFilters
  groups: ContactGroup[]
  stats: ContactStats
  countries: string[]
  imports: ContactImport[]
}>()

const { t, currentLocale } = useTrans()
const alert = useAlert()
const BASE = '/app/tools/contacts'

// --- filters (kept in the URL; the table reloads through Inertia) ----------
const search = ref(props.filters.q ?? '')
const loading = ref(false)

function reload(patch: Partial<ContactFilters>, resetPage = true) {
  const next: Record<string, string | number | undefined> = {
    ...props.filters,
    ...(resetPage ? { page: 1 } : {}),
    ...patch,
  }
  for (const key of Object.keys(next)) {
    if (next[key] === '' || next[key] === undefined || next[key] === null) delete next[key]
  }
  if (next.page === 1) delete next.page
  if (next.perPage === 25) delete next.perPage
  router.get(BASE, next, {
    preserveState: true,
    preserveScroll: true,
    replace: true,
    only: ['contacts', 'filters', 'groups', 'stats', 'imports'],
    onStart: () => (loading.value = true),
    onFinish: () => (loading.value = false),
  })
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => reload({ q: value.trim() || undefined }), 350)
})

const activeGroup = computed(() => props.filters.group ?? '')
const activeGroupObj = computed(() => props.groups.find((g) => g.id === activeGroup.value) ?? null)
const usedCountries = computed(() => countryOptions(props.countries, currentLocale.value))
const hasFilters = computed(
  () =>
    !!(props.filters.q || props.filters.status || props.filters.country || props.filters.optedOut)
)

function clearFilters() {
  search.value = ''
  reload({ q: undefined, status: undefined, country: undefined, optedOut: undefined })
}

// --- selection --------------------------------------------------------------
const selected = ref<string[]>([])
watch(
  () => props.contacts.data,
  () =>
    (selected.value = selected.value.filter((id) => props.contacts.data.some((c) => c.id === id)))
)
const allSelected = computed(
  () => props.contacts.data.length > 0 && selected.value.length === props.contacts.data.length
)
function toggleAll(value: boolean | 'indeterminate') {
  selected.value = value === true ? props.contacts.data.map((c) => c.id) : []
}
function toggleOne(id: string, value: boolean | 'indeterminate') {
  selected.value = value === true ? [...selected.value, id] : selected.value.filter((s) => s !== id)
}

// --- dialogs ----------------------------------------------------------------
const contactOpen = ref(false)
const editing = ref<ContactRow | null>(null)
const groupOpen = ref(false)
const editingGroup = ref<ContactGroup | null>(null)
const importOpen = ref(false)
const bulkGroupId = ref('')

function openAdd() {
  editing.value = null
  contactOpen.value = true
}
function openEdit(contact: ContactRow) {
  editing.value = contact
  contactOpen.value = true
}
function openGroup(group: ContactGroup | null) {
  editingGroup.value = group
  groupOpen.value = true
}

function refresh() {
  reload({}, false)
}

function onContactSaved(_contact: ContactRow, existing: boolean) {
  toast.success(existing ? t('contacts.toast.existing') : t('contacts.toast.saved'))
  refresh()
}

function onGroupSaved(group: ContactGroup) {
  toast.success(t('contacts.toast.group_saved'))
  refresh()
  if (!editingGroup.value && !importOpen.value) reload({ group: group.id })
}

async function removeGroup(group: ContactGroup) {
  const ok = await alert.alert('error', t('contacts.group.delete_title'), {
    description: t('contacts.group.delete_desc', { name: group.name }),
    confirmLabel: t('common.delete'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await api.del(`${BASE}/groups/${group.id}`)
    toast.success(t('contacts.toast.group_deleted'))
    reload({ group: activeGroup.value === group.id ? undefined : activeGroup.value || undefined })
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

async function removeContact(contact: ContactRow) {
  const ok = await alert.alert('error', t('contacts.delete_title'), {
    description: contact.phone,
    confirmLabel: t('common.delete'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await api.del(`${BASE}/${contact.id}`)
    toast.success(t('contacts.toast.deleted', { count: 1 }))
    refresh()
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

type BulkAction = 'delete' | 'add_to_group' | 'remove_from_group' | 'opt_out' | 'opt_in'
async function bulk(action: BulkAction, groupId?: string) {
  if (!selected.value.length) return
  if (action === 'delete') {
    const ok = await alert.alert(
      'error',
      t('contacts.bulk.delete_title', { count: selected.value.length }),
      {
        description: t('contacts.bulk.delete_desc'),
        confirmLabel: t('common.delete'),
        cancelLabel: t('common.cancel'),
      }
    )
    if (!ok) return
  }
  try {
    const res = await api.post<{ affected: number }>(`${BASE}/bulk`, {
      action,
      ids: selected.value,
      groupId,
    })
    toast.success(t(`contacts.bulk.done_${action}`, { count: res.affected }))
    selected.value = []
    bulkGroupId.value = ''
    refresh()
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

// --- imports (live over Centrifugo) ----------------------------------------
const liveImports = ref<Record<string, ContactImport>>({})
watch(
  () => props.imports,
  (list) => {
    for (const record of list) liveImports.value[record.id] = record
  },
  { immediate: true }
)
const recentImports = computed(() =>
  Object.values(liveImports.value)
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    .slice(0, 3)
)

let stopRealtime: (() => void) | undefined
onMounted(() => {
  stopRealtime = useRealtime().onPersonal((data) => {
    if (data?.type !== 'contact_import.updated' || !data.import) return
    const record = data.import as ContactImport
    const before = liveImports.value[record.id]?.status
    liveImports.value[record.id] = record
    if (record.status === 'completed' && before !== 'completed') {
      toast.success(t('contacts.toast.imported', { count: record.createdCount }))
      refresh()
    }
    if (record.status === 'failed' && before !== 'failed') {
      toast.error(record.error ?? t('common.error'))
    }
  })
})
onBeforeUnmount(() => {
  stopRealtime?.()
  clearTimeout(searchTimer)
})

function onImportStarted(record: ContactImport) {
  liveImports.value[record.id] = record
}

// --- pagination -----------------------------------------------------------
const meta = computed(() => props.contacts.meta)
const rangeFrom = computed(() =>
  meta.value.total ? (meta.value.page - 1) * meta.value.perPage + 1 : 0
)
const rangeTo = computed(() => Math.min(meta.value.page * meta.value.perPage, meta.value.total))

const statCards = computed(() => [
  { key: 'total', value: props.stats.total, cls: '' },
  { key: 'active', value: props.stats.active, cls: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'inactive', value: props.stats.inactive, cls: 'text-red-600 dark:text-red-400' },
  { key: 'not_checked', value: props.stats.notChecked, cls: 'text-muted-foreground' },
])

function groupName(id: string) {
  return props.groups.find((g) => g.id === id)?.name ?? ''
}
</script>

<template>
  <MetaHead :title="t('contacts.title')" :description="t('contacts.description')" />
  <App>
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/app/tools"
            class="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft class="h-4 w-4" /> {{ t('tools.title') }}
          </Link>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('contacts.title') }}</h2>
          <p class="text-muted-foreground">{{ t('contacts.description') }}</p>
        </div>
        <div class="flex gap-2">
          <Button variant="outline" @click="importOpen = true">
            <Upload class="h-4 w-4" /> {{ t('contacts.import.button') }}
          </Button>
          <Button @click="openAdd"><Plus class="h-4 w-4" /> {{ t('contacts.add') }}</Button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card v-for="s in statCards" :key="s.key" class="gap-1 py-4">
          <CardContent class="px-4">
            <p class="text-sm text-muted-foreground">{{ t(`contacts.stats.${s.key}`) }}</p>
            <p class="text-2xl font-bold tabular-nums" :class="s.cls">
              {{ s.value.toLocaleString() }}
            </p>
          </CardContent>
        </Card>
      </div>

      <div
        v-if="recentImports.some((i) => !['completed', 'failed'].includes(i.status))"
        class="grid gap-3"
      >
        <Card
          v-for="record in recentImports.filter((i) => !['completed', 'failed'].includes(i.status))"
          :key="record.id"
          class="py-4"
        >
          <CardContent class="px-4">
            <ImportProgress :record="record" :groups="groups" compact />
          </CardContent>
        </Card>
      </div>

      <div class="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <!-- Groups -->
        <aside class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-semibold">{{ t('contacts.groups') }}</h3>
            <Button
              variant="ghost"
              size="icon-sm"
              :aria-label="t('contacts.group.new')"
              @click="openGroup(null)"
            >
              <FolderPlus class="h-4 w-4" />
            </Button>
          </div>
          <nav class="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            <button
              type="button"
              class="flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-accent"
              :class="!activeGroup ? 'bg-accent font-medium' : ''"
              @click="reload({ group: undefined })"
            >
              <span class="flex items-center gap-2"
                ><Users class="h-4 w-4" /> {{ t('contacts.all') }}</span
              >
              <span class="text-xs text-muted-foreground tabular-nums">{{ stats.total }}</span>
            </button>
            <button
              type="button"
              class="flex shrink-0 items-center rounded-lg px-3 py-2 text-left text-sm transition hover:bg-accent"
              :class="activeGroup === 'none' ? 'bg-accent font-medium' : ''"
              @click="reload({ group: 'none' })"
            >
              {{ t('contacts.ungrouped') }}
            </button>
            <div
              v-for="g in groups"
              :key="g.id"
              class="group flex shrink-0 items-center rounded-lg transition hover:bg-accent"
              :class="activeGroup === g.id ? 'bg-accent font-medium' : ''"
            >
              <button
                type="button"
                class="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left text-sm"
                @click="reload({ group: g.id })"
              >
                <span class="truncate">{{ g.name }}</span>
                <span class="text-xs text-muted-foreground tabular-nums">{{ g.count }}</span>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    class="mr-1 shrink-0"
                    aria-label="Group actions"
                  >
                    <EllipsisVertical class="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem @click="openGroup(g)">
                    <Pencil class="mr-2 h-4 w-4" /> {{ t('contacts.group.rename') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" @click="removeGroup(g)">
                    <Trash2 class="mr-2 h-4 w-4" /> {{ t('common.delete') }}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </nav>
        </aside>

        <!-- Table -->
        <section class="flex min-w-0 flex-col gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative min-w-48 flex-1">
              <Search
                class="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input v-model="search" class="pl-9" :placeholder="t('contacts.search')" />
            </div>
            <NativeSelect
              :model-value="filters.status ?? ''"
              class="w-40"
              @update:model-value="
                (v) => reload({ status: (v as ContactFilters['status']) || undefined })
              "
            >
              <NativeSelectOption value="">{{
                t('contacts.filter.all_status')
              }}</NativeSelectOption>
              <NativeSelectOption
                v-for="s in ['not_checked', 'active', 'inactive']"
                :key="s"
                :value="s"
              >
                {{ t(`contacts.status.${s}`) }}
              </NativeSelectOption>
            </NativeSelect>
            <CountrySelect
              :model-value="filters.country ?? ''"
              class="w-44"
              :options="usedCountries"
              :empty-label="t('contacts.filter.all_countries')"
              @update:model-value="(v) => reload({ country: v || undefined })"
            />
            <NativeSelect
              :model-value="filters.optedOut ?? ''"
              class="w-40"
              @update:model-value="(v) => reload({ optedOut: (v as 'yes' | 'no') || undefined })"
            >
              <NativeSelectOption value="">{{
                t('contacts.filter.all_optout')
              }}</NativeSelectOption>
              <NativeSelectOption value="no">{{
                t('contacts.filter.subscribed')
              }}</NativeSelectOption>
              <NativeSelectOption value="yes">{{ t('contacts.opted_out') }}</NativeSelectOption>
            </NativeSelect>
            <NativeSelect
              :model-value="filters.sort ?? 'newest'"
              class="w-36"
              @update:model-value="(v) => reload({ sort: v as ContactFilters['sort'] })"
            >
              <NativeSelectOption
                v-for="s in ['newest', 'oldest', 'name', 'phone']"
                :key="s"
                :value="s"
              >
                {{ t(`contacts.sort.${s}`) }}
              </NativeSelectOption>
            </NativeSelect>
            <Button v-if="hasFilters" variant="ghost" size="sm" @click="clearFilters">
              <X class="h-4 w-4" /> {{ t('contacts.filter.clear') }}
            </Button>
          </div>

          <div
            v-if="selected.length"
            class="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm"
          >
            <span class="font-medium">{{
              t('contacts.bulk.selected', { count: selected.length })
            }}</span>
            <NativeSelect v-model="bulkGroupId" class="h-8 w-44">
              <NativeSelectOption value="">{{
                t('contacts.bulk.choose_group')
              }}</NativeSelectOption>
              <NativeSelectOption v-for="g in groups" :key="g.id" :value="g.id">{{
                g.name
              }}</NativeSelectOption>
            </NativeSelect>
            <Button
              size="sm"
              variant="outline"
              :disabled="!bulkGroupId"
              @click="bulk('add_to_group', bulkGroupId)"
            >
              {{ t('contacts.bulk.add_to_group') }}
            </Button>
            <Button
              v-if="activeGroupObj"
              size="sm"
              variant="outline"
              @click="bulk('remove_from_group', activeGroupObj.id)"
            >
              {{ t('contacts.bulk.remove_from', { name: activeGroupObj.name }) }}
            </Button>
            <Button size="sm" variant="outline" @click="bulk('opt_out')">{{
              t('contacts.bulk.opt_out')
            }}</Button>
            <Button size="sm" variant="outline" @click="bulk('opt_in')">{{
              t('contacts.bulk.opt_in')
            }}</Button>
            <Button size="sm" variant="destructive" @click="bulk('delete')">
              <Trash2 class="h-4 w-4" /> {{ t('common.delete') }}
            </Button>
          </div>

          <div class="overflow-hidden rounded-xl border" :class="loading ? 'opacity-60' : ''">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead class="w-10">
                    <Checkbox
                      :model-value="allSelected"
                      aria-label="Select all"
                      @update:model-value="toggleAll"
                    />
                  </TableHead>
                  <TableHead>{{ t('contacts.field.name') }}</TableHead>
                  <TableHead>{{ t('contacts.field.phone') }}</TableHead>
                  <TableHead class="hidden md:table-cell">{{
                    t('contacts.field.country')
                  }}</TableHead>
                  <TableHead>{{ t('contacts.field.status') }}</TableHead>
                  <TableHead class="hidden lg:table-cell">{{
                    t('contacts.field.groups')
                  }}</TableHead>
                  <TableHead class="hidden xl:table-cell">{{
                    t('contacts.field.added')
                  }}</TableHead>
                  <TableHead class="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow
                  v-for="c in contacts.data"
                  :key="c.id"
                  :data-state="selected.includes(c.id) ? 'selected' : undefined"
                >
                  <TableCell>
                    <Checkbox
                      :model-value="selected.includes(c.id)"
                      aria-label="Select row"
                      @update:model-value="(v) => toggleOne(c.id, v)"
                    />
                  </TableCell>
                  <TableCell class="max-w-48 truncate font-medium">
                    {{ c.name ?? '-' }}
                  </TableCell>
                  <TableCell class="font-mono text-sm tabular-nums">{{ c.phone }}</TableCell>
                  <TableCell class="hidden md:table-cell">
                    <span
                      v-if="c.country"
                      class="inline-flex items-center gap-1.5"
                      :title="countryName(c.country, currentLocale)"
                    >
                      <CountryFlag :code="c.country" /> {{ c.country }}
                    </span>
                  </TableCell>
                  <TableCell
                    ><WaStatusBadge :status="c.waStatus" :opted-out="c.optedOut"
                  /></TableCell>
                  <TableCell class="hidden lg:table-cell">
                    <div class="flex max-w-56 flex-wrap gap-1">
                      <Badge v-for="gid in c.groupIds.slice(0, 3)" :key="gid" variant="secondary">
                        {{ groupName(gid) }}
                      </Badge>
                      <Badge v-if="c.groupIds.length > 3" variant="outline"
                        >+{{ c.groupIds.length - 3 }}</Badge
                      >
                    </div>
                  </TableCell>
                  <TableCell class="hidden text-xs text-muted-foreground xl:table-cell">
                    {{ timeAgo(c.createdAt, currentLocale) }}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger as-child>
                        <Button variant="ghost" size="icon-sm" aria-label="Actions">
                          <EllipsisVertical class="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem @click="openEdit(c)">
                          <Pencil class="mr-2 h-4 w-4" /> {{ t('contacts.edit') }}
                        </DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" @click="removeContact(c)">
                          <Trash2 class="mr-2 h-4 w-4" /> {{ t('common.delete') }}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
                <TableRow v-if="!contacts.data.length">
                  <TableCell :colspan="8" class="h-40 text-center text-muted-foreground">
                    <div class="flex flex-col items-center gap-3">
                      <span>{{
                        hasFilters || activeGroup
                          ? t('contacts.empty.filtered')
                          : t('contacts.empty.title')
                      }}</span>
                      <div v-if="!hasFilters && !activeGroup" class="flex gap-2">
                        <Button size="sm" variant="outline" @click="importOpen = true">
                          <Upload class="h-4 w-4" /> {{ t('contacts.import.button') }}
                        </Button>
                        <Button size="sm" @click="openAdd"
                          ><Plus class="h-4 w-4" /> {{ t('contacts.add') }}</Button
                        >
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <div
            class="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
          >
            <div class="flex items-center gap-2">
              <span>{{
                t('contacts.showing', { from: rangeFrom, to: rangeTo, total: meta.total })
              }}</span>
              <NativeSelect
                :model-value="String(meta.perPage)"
                class="h-8 w-20"
                @update:model-value="(v) => reload({ perPage: Number(v) })"
              >
                <NativeSelectOption v-for="n in [10, 25, 50, 100]" :key="n" :value="String(n)">{{
                  n
                }}</NativeSelectOption>
              </NativeSelect>
            </div>
            <Pagination
              v-if="meta.lastPage > 1"
              v-slot="{ page }"
              :total="meta.total"
              :items-per-page="meta.perPage"
              :page="meta.page"
              :sibling-count="1"
              show-edges
              class="mx-0 w-auto"
              @update:page="(p: number) => reload({ page: p }, false)"
            >
              <PaginationContent v-slot="{ items }">
                <PaginationPrevious />
                <template v-for="(item, index) in items" :key="index">
                  <PaginationItem
                    v-if="item.type === 'page'"
                    :value="item.value"
                    :is-active="item.value === page"
                  >
                    {{ item.value }}
                  </PaginationItem>
                  <PaginationEllipsis v-else :index="index" />
                </template>
                <PaginationNext />
              </PaginationContent>
            </Pagination>
          </div>
        </section>
      </div>
    </div>

    <ContactDialog
      v-model:open="contactOpen"
      :contact="editing"
      :groups="groups"
      :countries="countries"
      :default-group-id="activeGroupObj?.id"
      @saved="onContactSaved"
    />
    <GroupDialog v-model:open="groupOpen" :group="editingGroup" @saved="onGroupSaved" />
    <ImportDialog
      v-model:open="importOpen"
      :groups="groups"
      :countries="countries"
      :default-group-id="activeGroupObj?.id"
      :imports="liveImports"
      @started="onImportStarted"
      @new-group="openGroup(null)"
    />
  </App>
</template>
