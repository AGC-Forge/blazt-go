<script setup lang="ts">
import { ArrowLeft, ShieldCheck, TriangleAlert } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Link } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'
import RunCard from '~/components/validator/RunCard.vue'
import ResultsDialog from '~/components/validator/ResultsDialog.vue'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { ValidationRun, ValidatorDevice } from '~/components/validator/types'
import { countryOptions } from '~/components/contacts/countries'
import CountrySelect from '~/components/CountrySelect.vue'
import { api, type ApiError } from '~/composables/useApi'
import { useAlert } from '~/composables/useAlert'
import { useRealtime } from '~/composables/useRealtime'

const props = defineProps<{
  devices: ValidatorDevice[]
  groups: { id: string; name: string; count: number }[]
  runs: ValidationRun[]
  contactStats: { total: number; notChecked: number; active: number; inactive: number }
  countries: string[]
}>()

const { t, currentLocale } = useTrans()
const alert = useAlert()
const BASE = '/app/tools/validator'

const onlineDevices = computed(() => props.devices.filter((d) => d.status === 'connected'))

// --- form ---------------------------------------------------------------------
const mode = ref<'database' | 'manual'>('database')
const channelId = ref(onlineDevices.value[0]?.id ?? '')
const speed = ref<'safe' | 'normal' | 'fast'>('normal')
const groupId = ref('')
const statuses = ref<string[]>(['not_checked'])
const text = ref('')
const country = ref('ID')
const estimate = ref<number | null>(null)
const starting = ref(false)
const formError = ref<string | null>(null)

const countryList = computed(() => countryOptions(props.countries, currentLocale.value))
const lineCount = computed(() => text.value.split(/\r?\n/).filter((l) => l.trim()).length)

function toggleStatus(status: string, checked: boolean | 'indeterminate') {
  statuses.value =
    checked === true
      ? [...new Set([...statuses.value, status])]
      : statuses.value.filter((s) => s !== status)
}

let estimateTimer: ReturnType<typeof setTimeout> | undefined
watch(
  [groupId, statuses, mode],
  () => {
    clearTimeout(estimateTimer)
    if (mode.value !== 'database' || !statuses.value.length) return (estimate.value = null)
    estimateTimer = setTimeout(async () => {
      try {
        const res = await api.post<{ count: number }>(`${BASE}/estimate`, {
          groupId: groupId.value || undefined,
          statuses: statuses.value,
        })
        estimate.value = res.count
      } catch {
        estimate.value = null
      }
    }, 250)
  },
  { immediate: true, deep: true }
)

const canStart = computed(() => {
  if (!channelId.value) return false
  if (mode.value === 'database') return statuses.value.length > 0 && (estimate.value ?? 0) > 0
  return lineCount.value > 0
})

/** Rough duration at the chosen pace. */
const eta = computed(() => {
  const count = mode.value === 'database' ? (estimate.value ?? 0) : lineCount.value
  const delay = { safe: 3, normal: 1.5, fast: 0.7 }[speed.value]
  const minutes = Math.ceil((count * (delay + 0.3)) / 60)
  return minutes < 60
    ? t('validator.eta_minutes', { count: minutes })
    : t('validator.eta_hours', { count: Math.round((minutes / 60) * 10) / 10 })
})

async function start() {
  starting.value = true
  formError.value = null
  try {
    const res = await api.post<{ run: ValidationRun }>(`${BASE}/runs`, {
      mode: mode.value,
      channelId: channelId.value,
      speed: speed.value,
      ...(mode.value === 'database'
        ? { groupId: groupId.value || undefined, statuses: statuses.value }
        : { text: text.value, defaultCountry: country.value }),
    })
    upsert(res.run)
    toast.success(t('validator.started'))
    if (mode.value === 'manual') text.value = ''
  } catch (e) {
    const err = e as ApiError
    formError.value = Object.values(err.fields ?? {})[0] ?? err.message
  } finally {
    starting.value = false
  }
}

// --- runs ---------------------------------------------------------------------
const runs = ref<ValidationRun[]>([...props.runs])
const busy = ref<Record<string, boolean>>({})
const resultsOpen = ref(false)
const selectedId = ref<string | null>(null)
const selected = computed(() => runs.value.find((r) => r.id === selectedId.value) ?? null)

function upsert(run: ValidationRun) {
  const index = runs.value.findIndex((r) => r.id === run.id)
  if (index === -1) runs.value.unshift(run)
  else runs.value[index] = run
}

async function act(run: ValidationRun, action: 'cancel' | 'resume') {
  busy.value[run.id] = true
  try {
    const res = await api.post<{ run: ValidationRun }>(`${BASE}/runs/${run.id}/${action}`, {
      channelId: action === 'resume' ? channelId.value || undefined : undefined,
    })
    upsert(res.run)
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    busy.value[run.id] = false
  }
}

async function remove(run: ValidationRun) {
  const ok = await alert.alert('error', t('validator.delete_title'), {
    description: t('validator.delete_desc'),
    confirmLabel: t('common.delete'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await api.del(`${BASE}/runs/${run.id}`)
    runs.value = runs.value.filter((r) => r.id !== run.id)
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

function openResults(run: ValidationRun) {
  selectedId.value = run.id
  resultsOpen.value = true
}

let stopRealtime: (() => void) | undefined
onMounted(() => {
  stopRealtime = useRealtime().onPersonal((data) => {
    if (data?.type !== 'validation.updated' || !data.run) return
    const before = runs.value.find((r) => r.id === data.run.id)?.status
    upsert(data.run)
    if (data.run.status === 'completed' && before !== 'completed') {
      toast.success(t('validator.finished', { count: data.run.activeCount }))
    }
  })
})
onBeforeUnmount(() => {
  stopRealtime?.()
  clearTimeout(estimateTimer)
})

const statCards = computed(() => [
  { key: 'not_checked', value: props.contactStats.notChecked, cls: '' },
  {
    key: 'active',
    value: props.contactStats.active,
    cls: 'text-emerald-600 dark:text-emerald-400',
  },
  { key: 'inactive', value: props.contactStats.inactive, cls: 'text-red-600 dark:text-red-400' },
])
</script>

<template>
  <MetaHead :title="t('validator.title')" :description="t('validator.description')" />
  <App>
    <div class="flex flex-col gap-6">
      <div>
        <Link
          href="/app/tools"
          class="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft class="h-4 w-4" /> {{ t('tools.title') }}
        </Link>
        <h2 class="text-2xl font-bold sm:text-3xl">{{ t('validator.title') }}</h2>
        <p class="text-muted-foreground">{{ t('validator.description') }}</p>
      </div>

      <div class="grid grid-cols-3 gap-3">
        <Card v-for="s in statCards" :key="s.key" class="gap-1 py-4">
          <CardContent class="px-4">
            <p class="text-sm text-muted-foreground">{{ t(`contacts.stats.${s.key}`) }}</p>
            <p class="text-2xl font-bold tabular-nums" :class="s.cls">
              {{ s.value.toLocaleString() }}
            </p>
          </CardContent>
        </Card>
      </div>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <!-- New check -->
        <Card>
          <CardHeader>
            <CardTitle class="flex items-center gap-2 text-base">
              <ShieldCheck class="h-5 w-5 text-primary" /> {{ t('validator.new') }}
            </CardTitle>
          </CardHeader>
          <CardContent class="flex flex-col gap-4">
            <Alert v-if="!onlineDevices.length">
              <TriangleAlert />
              <AlertTitle>{{ t('validator.no_device_title') }}</AlertTitle>
              <AlertDescription>
                {{ t('validator.no_device_desc') }}
                <Link href="/app/devices" class="font-medium underline">{{
                  t('devices.title')
                }}</Link>
              </AlertDescription>
            </Alert>

            <Field>
              <FieldLabel for="v-device">{{ t('validator.device') }}</FieldLabel>
              <NativeSelect id="v-device" v-model="channelId">
                <NativeSelectOption value="" disabled>{{
                  t('validator.choose_device')
                }}</NativeSelectOption>
                <NativeSelectOption
                  v-for="d in devices"
                  :key="d.id"
                  :value="d.id"
                  :disabled="d.status !== 'connected'"
                >
                  {{ d.name }}{{ d.phoneNumber ? ` (+${d.phoneNumber})` : '' }}
                  {{ d.status !== 'connected' ? `· ${t(`devices.status.${d.status}`)}` : '' }}
                </NativeSelectOption>
              </NativeSelect>
            </Field>

            <Tabs v-model="mode">
              <TabsList class="grid w-full grid-cols-2">
                <TabsTrigger value="database">{{ t('validator.mode.database') }}</TabsTrigger>
                <TabsTrigger value="manual">{{ t('validator.mode.manual') }}</TabsTrigger>
              </TabsList>
              <TabsContent value="database" class="flex flex-col gap-4 pt-2">
                <Field>
                  <FieldLabel for="v-group">{{ t('contacts.field.group') }}</FieldLabel>
                  <NativeSelect id="v-group" v-model="groupId">
                    <NativeSelectOption value="">{{ t('contacts.all') }}</NativeSelectOption>
                    <NativeSelectOption v-for="g in groups" :key="g.id" :value="g.id">
                      {{ g.name }} ({{ g.count }})
                    </NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel>{{ t('validator.which_contacts') }}</FieldLabel>
                  <div class="flex flex-col gap-2">
                    <Label
                      v-for="s in ['not_checked', 'inactive', 'active']"
                      :key="s"
                      class="flex cursor-pointer items-center gap-2 font-normal"
                    >
                      <Checkbox
                        :model-value="statuses.includes(s)"
                        @update:model-value="(v) => toggleStatus(s, v)"
                      />
                      {{ t(`validator.recheck.${s}`) }}
                    </Label>
                  </div>
                </Field>
                <p class="text-sm">
                  <span v-if="estimate !== null" class="font-medium">
                    {{ t('validator.will_check', { count: estimate.toLocaleString() }) }}
                  </span>
                </p>
              </TabsContent>
              <TabsContent value="manual" class="flex flex-col gap-4 pt-2">
                <Field>
                  <FieldLabel for="v-text">{{ t('validator.numbers_label') }}</FieldLabel>
                  <Textarea
                    id="v-text"
                    v-model="text"
                    rows="7"
                    class="font-mono text-sm"
                    placeholder="6281234567890&#10;081234567891"
                  />
                  <FieldDescription>{{
                    t('contacts.import.lines', { count: lineCount })
                  }}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel for="v-country">{{
                    t('contacts.import.default_country')
                  }}</FieldLabel>
                  <CountrySelect id="v-country" v-model="country" :options="countryList" />
                </Field>
              </TabsContent>
            </Tabs>

            <Field>
              <FieldLabel for="v-speed">{{ t('validator.speed') }}</FieldLabel>
              <NativeSelect id="v-speed" v-model="speed">
                <NativeSelectOption v-for="s in ['safe', 'normal', 'fast']" :key="s" :value="s">
                  {{ t(`validator.speeds.${s}`) }}
                </NativeSelectOption>
              </NativeSelect>
              <FieldDescription>{{ t('validator.speed_help') }} {{ eta }}</FieldDescription>
            </Field>

            <p v-if="formError" class="text-sm text-destructive">{{ formError }}</p>
            <Button :disabled="!canStart || starting" @click="start">
              <Spinner v-if="starting" /> {{ t('validator.start') }}
            </Button>
          </CardContent>
        </Card>

        <!-- Runs -->
        <section class="flex flex-col gap-3">
          <h3 class="text-sm font-semibold">{{ t('validator.history') }}</h3>
          <ScrollArea class="max-h-170 rounded-md border p-1">
            <RunCard
              v-for="run in runs"
              :key="run.id"
              :run="run"
              :devices="devices"
              :busy="busy[run.id]"
              @open="openResults(run)"
              @cancel="act(run, 'cancel')"
              @resume="act(run, 'resume')"
              @remove="remove(run)"
            />
          </ScrollArea>
          <Empty v-if="!runs.length" class="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon"><ShieldCheck /></EmptyMedia>
              <EmptyTitle>{{ t('validator.empty_title') }}</EmptyTitle>
              <EmptyDescription>{{ t('validator.empty_desc') }}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      </div>
    </div>

    <ResultsDialog v-model:open="resultsOpen" :run="selected" :groups="groups" />
  </App>
</template>
