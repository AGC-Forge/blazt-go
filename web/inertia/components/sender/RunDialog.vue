<script setup lang="ts">
import { Clock, Rocket, TriangleAlert } from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import { api, type ApiError } from '~/composables/useApi'
import type { Campaign, Option, SenderDevice, TemplateGroupOption } from './types'

const props = defineProps<{
  devices: SenderDevice[]
  contactGroups: Option[]
  templateGroups: TemplateGroupOption[]
  defaults: {
    intervalMin: number
    intervalMax: number
    onlyActive: boolean
    resendWindowDays: number
    dailyLimit: number
    hoursEnabled: boolean
    hoursStart: string
    hoursEnd: string
    timezone: string
    nextStartAt: string | null
  }
}>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ started: [campaign: Campaign] }>()
const { t } = useTrans()

const form = reactive({
  name: '',
  channelIds: [] as string[],
  contactGroupIds: [] as string[],
  templateGroupId: '',
  intervalMin: 15,
  intervalMax: 45,
  limit: false,
  maxRecipients: 100,
})
const audience = ref<{
  inGroups: number
  optedOut: number
  notActive: number
  recent: number
  sendable: number
  nextStartAt?: string | null
} | null>(null)
const errors = ref<Record<string, string>>({})
const error = ref<string | null>(null)
const saving = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  const d = new Date()
  form.name = `Campaign ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
  form.channelIds = props.devices
    .filter((x) => x.status === 'connected')
    .slice(0, 1)
    .map((x) => x.id)
  form.contactGroupIds = []
  form.templateGroupId = props.templateGroups[0]?.id ?? ''
  form.intervalMin = props.defaults.intervalMin
  form.intervalMax = props.defaults.intervalMax
  form.limit = false
  form.maxRecipients = 100
  audience.value = null
  errors.value = {}
  error.value = null
})

function toggle(list: string[], id: string, on: boolean | 'indeterminate') {
  const i = list.indexOf(id)
  if (on === true && i === -1) list.push(id)
  if (on !== true && i !== -1) list.splice(i, 1)
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => [...form.contactGroupIds],
  (ids) => {
    clearTimeout(timer)
    if (!ids.length) return (audience.value = null)
    timer = setTimeout(async () => {
      try {
        audience.value = await api.post('/app/sender/audience', { contactGroupIds: ids })
      } catch {
        audience.value = null
      }
    }, 250)
  }
)

const selectedDevices = computed(() => props.devices.filter((d) => form.channelIds.includes(d.id)))
const templateGroup = computed(() =>
  props.templateGroups.find((g) => g.id === form.templateGroupId)
)

/** Devices that cannot send anything from the chosen template group. */
const mismatch = computed(() => {
  const types = templateGroup.value?.types ?? []
  return selectedDevices.value.filter((d) =>
    d.type === 'whatsapp_meta'
      ? !types.includes('waba')
      : !types.some((x) => ['text', 'media', 'poll'].includes(x))
  )
})

const recipients = computed(() => {
  const n = audience.value?.sendable ?? 0
  return form.limit ? Math.min(n, form.maxRecipients || 0) : n
})

/** Rough duration from the average interval and the daily cap of the devices. */
const estimate = computed(() => {
  const n = recipients.value
  if (!n || !selectedDevices.value.length) return null
  const avg = (Number(form.intervalMin) + Number(form.intervalMax)) / 2
  const hours = (n * avg) / 3600
  const perDay = props.defaults.dailyLimit * selectedDevices.value.length
  const days = Math.ceil(n / perDay)
  return days > 1
    ? t('sender.run.eta_days', { days, perDay })
    : hours < 1
      ? t('sender.run.eta_minutes', { count: Math.max(1, Math.round(hours * 60)) })
      : t('sender.run.eta_hours', { count: Math.round(hours * 10) / 10 })
})

/** When sending hours are on and it is outside them now: the time sending starts, in the viewer's clock. */
const waitUntil = computed(() => {
  const iso = audience.value ? audience.value.nextStartAt : props.defaults.nextStartAt
  if (!iso) return null
  const at = new Date(iso)
  const sameDay = at.toDateString() === new Date().toDateString()
  const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return sameDay
    ? t('sender.run.today_at', { time })
    : t('sender.run.tomorrow_at', { time, date: at.toLocaleDateString() })
})

const canRun = computed(
  () =>
    form.name.trim() &&
    form.channelIds.length &&
    form.contactGroupIds.length &&
    form.templateGroupId &&
    !mismatch.value.length &&
    recipients.value > 0
)

async function submit() {
  saving.value = true
  errors.value = {}
  error.value = null
  try {
    const res = await api.post<{ campaign: Campaign }>('/app/sender/campaigns', {
      name: form.name,
      channelIds: form.channelIds,
      contactGroupIds: form.contactGroupIds,
      templateGroupId: form.templateGroupId,
      intervalMin: Number(form.intervalMin),
      intervalMax: Number(form.intervalMax),
      maxRecipients: form.limit ? Number(form.maxRecipients) : null,
    })
    open.value = false
    emit('started', res.campaign)
  } catch (e) {
    const err = e as ApiError
    errors.value = err.fields ?? {}
    if (!Object.keys(errors.value).length) error.value = err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{{ t('sender.run.title') }}</DialogTitle>
        <DialogDescription>{{ t('sender.run.desc') }}</DialogDescription>
      </DialogHeader>

      <form class="flex flex-col gap-5" @submit.prevent="submit">
        <Field>
          <FieldLabel for="c-name">{{ t('sender.run.name') }}</FieldLabel>
          <Input id="c-name" v-model="form.name" maxlength="120" required />
        </Field>

        <Field>
          <FieldLabel>{{ t('sender.run.devices') }}</FieldLabel>
          <p v-if="!devices.length" class="text-sm text-muted-foreground">
            {{ t('sender.run.no_devices') }}
            <Link href="/app/devices" class="underline">{{ t('devices.title') }}</Link>
          </p>
          <div class="grid gap-2 sm:grid-cols-2">
            <Label
              v-for="d in devices"
              :key="d.id"
              class="flex cursor-pointer items-center gap-2 rounded-md border p-2 font-normal"
              :class="d.status !== 'connected' ? 'opacity-60' : ''"
            >
              <Checkbox
                :model-value="form.channelIds.includes(d.id)"
                @update:model-value="(v) => toggle(form.channelIds, d.id, v)"
              />
              <span class="min-w-0 flex-1">
                <span class="block truncate">{{ d.name }}</span>
                <span class="block text-xs text-muted-foreground">
                  {{ d.type === 'whatsapp_meta' ? 'Meta WABA' : 'WAHA' }} ·
                  {{ t(`devices.status.${d.status}`) }}
                </span>
              </span>
            </Label>
          </div>
          <FieldDescription>{{ t('sender.run.devices_help') }}</FieldDescription>
          <FieldError v-if="errors.channelIds">{{ errors.channelIds }}</FieldError>
        </Field>

        <Field>
          <FieldLabel>{{ t('sender.run.contact_groups') }}</FieldLabel>
          <div class="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
            <Label
              v-for="g in contactGroups"
              :key="g.id"
              class="flex cursor-pointer items-center gap-2 rounded-md border p-2 font-normal"
            >
              <Checkbox
                :model-value="form.contactGroupIds.includes(g.id)"
                @update:model-value="(v) => toggle(form.contactGroupIds, g.id, v)"
              />
              <span class="flex-1 truncate">{{ g.name }}</span>
              <span class="text-xs tabular-nums text-muted-foreground">{{ g.count }}</span>
            </Label>
          </div>
          <div v-if="audience" class="rounded-md bg-muted/50 p-3 text-sm">
            <p class="font-medium">
              {{ t('sender.run.will_send', { count: audience.sendable.toLocaleString() }) }}
            </p>
            <p class="text-xs text-muted-foreground">
              {{
                t('sender.run.excluded', {
                  optedOut: audience.optedOut,
                  notActive: audience.notActive,
                  recent: audience.recent,
                })
              }}
            </p>
          </div>
          <FieldError v-if="errors.contactGroupIds">{{ errors.contactGroupIds }}</FieldError>
        </Field>

        <Field>
          <FieldLabel for="c-tpl">{{ t('sender.run.template_group') }}</FieldLabel>
          <NativeSelect id="c-tpl" v-model="form.templateGroupId">
            <NativeSelectOption v-for="g in templateGroups" :key="g.id" :value="g.id">
              {{ g.name }} ({{ g.count }})
            </NativeSelectOption>
          </NativeSelect>
          <p
            v-if="mismatch.length"
            class="flex items-start gap-1.5 text-sm text-amber-600 dark:text-amber-400"
          >
            <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
            {{ t('sender.run.mismatch', { devices: mismatch.map((d) => d.name).join(', ') }) }}
          </p>
          <FieldError v-if="errors.templateGroupId">{{ errors.templateGroupId }}</FieldError>
        </Field>

        <div class="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>{{ t('sender.run.interval') }}</FieldLabel>
            <div class="flex items-center gap-2">
              <Input
                v-model.number="form.intervalMin"
                type="number"
                min="1"
                max="3600"
                class="w-24"
              />
              <span class="text-muted-foreground">–</span>
              <Input
                v-model.number="form.intervalMax"
                type="number"
                min="1"
                max="3600"
                class="w-24"
              />
              <span class="text-sm text-muted-foreground">{{ t('sender.run.seconds') }}</span>
            </div>
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal">
              <Switch v-model="form.limit" /> {{ t('sender.run.max_recipients') }}
            </Label>
            <Input
              v-if="form.limit"
              v-model.number="form.maxRecipients"
              type="number"
              min="1"
              class="w-32"
            />
          </Field>
        </div>

        <div class="rounded-md border p-3 text-sm text-muted-foreground">
          <p>
            {{ t('sender.run.summary', { count: recipients.toLocaleString() }) }} {{ estimate }}
          </p>
          <p
            v-if="waitUntil"
            class="mt-2 flex items-start gap-1.5 rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400"
          >
            <Clock class="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {{
                t('sender.run.outside_hours', {
                  start: defaults.hoursStart,
                  end: defaults.hoursEnd,
                  timezone: defaults.timezone,
                  when: waitUntil,
                })
              }}
              <Link href="/app/settings" class="underline">{{
                t('sender.run.change_settings')
              }}</Link>
            </span>
          </p>
          <p v-else-if="defaults.hoursEnabled" class="text-xs">
            {{ t('sender.run.hours', { start: defaults.hoursStart, end: defaults.hoursEnd }) }}
            <Link href="/app/settings" class="underline">{{
              t('sender.run.change_settings')
            }}</Link>
          </p>
        </div>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <DialogFooter>
          <Button type="button" variant="outline" @click="open = false">{{
            t('common.cancel')
          }}</Button>
          <Button type="submit" :disabled="!canRun || saving">
            <Spinner v-if="saving" /><Rocket v-else class="h-4 w-4" /> {{ t('sender.run.start') }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
