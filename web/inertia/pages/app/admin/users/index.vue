<script setup lang="ts">
import { ArrowLeft, LogIn, Pencil, Search } from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import { router } from '@inertiajs/vue3'
import { toast } from 'vue-sonner'
import MetaHead from '@/components/MetaHead.vue'
import { api, type ApiError } from '~/composables/useApi'
import { useAlert } from '~/composables/useAlert'
import { timeAgo } from '~/lib/time'

type QuotaKey = 'devices' | 'contacts' | 'activeCampaigns' | 'messagesPerDay'
type Quota = Record<QuotaKey, number>
type Row = {
  id: string
  fullName: string | null
  email: string
  role: string
  status: string
  quota: Partial<Quota> | null
  lastLoginAt: string | null
  createdAt: string
  usage: Quota
}

const props = defineProps<{ defaultQuota: Quota }>()
const { t, currentLocale } = useTrans()
const alert = useAlert()
const KEYS: QuotaKey[] = ['devices', 'contacts', 'activeCampaigns', 'messagesPerDay']

const filters = reactive({ q: '', role: '', status: '' })
const rows = ref<Row[]>([])
const me = ref('')
const meta = ref({ total: 0, page: 1, lastPage: 1 })
const loading = ref(false)

async function load(page = 1) {
  loading.value = true
  try {
    const qs = new URLSearchParams({ page: String(page) })
    for (const [k, v] of Object.entries(filters)) if (v) qs.set(k, v)
    const res = await api.get<{ me: string; data: Row[]; meta: typeof meta.value }>(
      `/app/admin/users/list?${qs}`
    )
    rows.value = res.data
    me.value = res.me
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
  () => [filters.role, filters.status],
  () => load()
)

const limitOf = (row: Row, key: QuotaKey) => row.quota?.[key] ?? props.defaultQuota[key]
const usageText = (row: Row, key: QuotaKey) => {
  const limit = limitOf(row, key)
  if (row.role === 'admin' || !limit) return `${row.usage[key].toLocaleString()} / ∞`
  return `${row.usage[key].toLocaleString()} / ${limit.toLocaleString()}`
}
const over = (row: Row, key: QuotaKey) =>
  row.role !== 'admin' && !!limitOf(row, key) && row.usage[key] >= limitOf(row, key)

// --- edit dialog ---
const editing = ref<Row | null>(null)
const form = reactive({ role: 'user', status: 'active', quota: {} as Record<QuotaKey, string> })
const saving = ref(false)
function edit(row: Row) {
  editing.value = row
  form.role = row.role
  form.status = row.status
  form.quota = Object.fromEntries(
    KEYS.map((k) => [k, row.quota?.[k] === undefined ? '' : String(row.quota[k])])
  ) as Record<QuotaKey, string>
}
async function save() {
  if (!editing.value) return
  const row = editing.value
  if (form.status === 'suspended' && row.status !== 'suspended') {
    const ok = await alert.alert('warning', t('admin.users.suspend_title', { email: row.email }), {
      description: t('admin.users.suspend_desc'),
      confirmLabel: t('admin.users.suspend'),
      cancelLabel: t('common.cancel'),
    })
    if (!ok) return
  }
  saving.value = true
  try {
    const quota = Object.fromEntries(
      KEYS.map((k) => [k, form.quota[k] === '' ? null : Number(form.quota[k])])
    )
    await api.patch(`/app/admin/users/${row.id}`, { role: form.role, status: form.status, quota })
    toast.success(t('admin.users.saved'))
    editing.value = null
    load(meta.value.page)
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    saving.value = false
  }
}

async function impersonate(row: Row) {
  const ok = await alert.alert('info', t('admin.users.impersonate_title', { email: row.email }), {
    description: t('admin.users.impersonate_desc'),
    confirmLabel: t('admin.users.impersonate'),
    cancelLabel: t('common.cancel'),
  })
  if (ok) router.post(`/app/admin/users/${row.id}/impersonate`)
}
</script>

<template>
  <MetaHead :title="t('admin.users')" />
  <App>
    <div class="flex flex-col gap-5">
      <div>
        <Link
          href="/app/admin"
          class="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft class="h-4 w-4" /> {{ t('admin.title') }}
        </Link>
        <h2 class="text-2xl font-bold sm:text-3xl">{{ t('admin.users') }}</h2>
        <p class="text-muted-foreground">{{ t('admin.users.description') }}</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <div class="relative min-w-52 flex-1">
          <Search class="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
          <Input v-model="filters.q" class="pl-8" :placeholder="t('admin.users.search')" />
        </div>
        <NativeSelect v-model="filters.role" class="w-36">
          <NativeSelectOption value="">{{ t('admin.users.all_roles') }}</NativeSelectOption>
          <NativeSelectOption value="admin">Admin</NativeSelectOption>
          <NativeSelectOption value="user">User</NativeSelectOption>
        </NativeSelect>
        <NativeSelect v-model="filters.status" class="w-36">
          <NativeSelectOption value="">{{ t('admin.users.all_status') }}</NativeSelectOption>
          <NativeSelectOption value="active">{{
            t('admin.users.status.active')
          }}</NativeSelectOption>
          <NativeSelectOption value="suspended">{{
            t('admin.users.status.suspended')
          }}</NativeSelectOption>
        </NativeSelect>
      </div>

      <div class="overflow-x-auto rounded-lg border" :class="loading ? 'opacity-60' : ''">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{{ t('admin.users.user') }}</TableHead>
              <TableHead>{{ t('admin.users.role') }}</TableHead>
              <TableHead class="hidden md:table-cell">{{ t('admin.users.usage') }}</TableHead>
              <TableHead class="hidden sm:table-cell">{{ t('admin.users.last_login') }}</TableHead>
              <TableHead class="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="r in rows" :key="r.id">
              <TableCell>
                <p class="max-w-48 truncate font-medium">{{ r.fullName || r.email }}</p>
                <p class="max-w-48 truncate text-xs text-muted-foreground">{{ r.email }}</p>
              </TableCell>
              <TableCell>
                <div class="flex flex-wrap gap-1">
                  <Badge :variant="r.role === 'admin' ? 'default' : 'secondary'">{{
                    r.role
                  }}</Badge>
                  <Badge v-if="r.status === 'suspended'" variant="destructive">
                    {{ t('admin.users.status.suspended') }}
                  </Badge>
                  <Badge v-if="r.quota" variant="outline">{{
                    t('admin.users.custom_quota')
                  }}</Badge>
                </div>
              </TableCell>
              <TableCell class="hidden md:table-cell">
                <div class="grid grid-cols-2 gap-x-4 text-xs tabular-nums">
                  <span
                    v-for="k in KEYS"
                    :key="k"
                    :class="over(r, k) ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'"
                  >
                    {{ t(`admin.quota.${k}`) }}: {{ usageText(r, k) }}
                  </span>
                </div>
              </TableCell>
              <TableCell class="hidden text-xs text-muted-foreground sm:table-cell">
                {{ timeAgo(r.lastLoginAt, currentLocale) ?? '-' }}
              </TableCell>
              <TableCell>
                <div class="flex justify-end gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    class="h-8 w-8"
                    :aria-label="t('common.edit')"
                    @click="edit(r)"
                  >
                    <Pencil class="h-4 w-4" />
                  </Button>
                  <Button
                    v-if="r.id !== me && r.role !== 'admin' && r.status === 'active'"
                    size="icon"
                    variant="ghost"
                    class="h-8 w-8"
                    :aria-label="t('admin.users.impersonate')"
                    :title="t('admin.users.impersonate')"
                    @click="impersonate(r)"
                  >
                    <LogIn class="h-4 w-4" />
                  </Button>
                </div>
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
    </div>

    <Dialog :open="!!editing" @update:open="(v) => !v && (editing = null)">
      <DialogContent v-if="editing" class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ editing.fullName || editing.email }}</DialogTitle>
          <DialogDescription>{{ editing.email }}</DialogDescription>
        </DialogHeader>
        <form class="flex flex-col gap-4" @submit.prevent="save">
          <div class="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel for="u-role">{{ t('admin.users.role') }}</FieldLabel>
              <NativeSelect id="u-role" v-model="form.role" :disabled="editing.id === me">
                <NativeSelectOption value="user">User</NativeSelectOption>
                <NativeSelectOption value="admin">Admin</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel for="u-status">{{ t('admin.users.status_label') }}</FieldLabel>
              <NativeSelect id="u-status" v-model="form.status" :disabled="editing.id === me">
                <NativeSelectOption value="active">{{
                  t('admin.users.status.active')
                }}</NativeSelectOption>
                <NativeSelectOption value="suspended">{{
                  t('admin.users.status.suspended')
                }}</NativeSelectOption>
              </NativeSelect>
            </Field>
          </div>
          <div class="flex flex-col gap-2">
            <p class="text-sm font-medium">{{ t('admin.users.quota_title') }}</p>
            <p class="text-xs text-muted-foreground">{{ t('admin.users.quota_help') }}</p>
            <div class="grid grid-cols-2 gap-3">
              <Field v-for="k in KEYS" :key="k">
                <FieldLabel :for="`q-${k}`" class="text-xs">{{ t(`admin.quota.${k}`) }}</FieldLabel>
                <Input
                  :id="`q-${k}`"
                  v-model="form.quota[k]"
                  type="number"
                  min="0"
                  :placeholder="
                    t('admin.users.default_value', {
                      value: defaultQuota[k] ? defaultQuota[k].toLocaleString() : '∞',
                    })
                  "
                />
              </Field>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" @click="editing = null">{{
              t('common.cancel')
            }}</Button>
            <Button type="submit" :disabled="saving"
              ><Spinner v-if="saving" /> {{ t('common.save') }}</Button
            >
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </App>
</template>
