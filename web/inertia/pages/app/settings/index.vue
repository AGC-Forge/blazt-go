<script setup lang="ts">
import { RotateCcw, Save } from '@lucide/vue'
import { toast } from 'vue-sonner'
import MetaHead from '@/components/MetaHead.vue'
import { api, type ApiError } from '~/composables/useApi'

type SenderSettings = {
  intervalMin: number
  intervalMax: number
  restEvery: number
  restMinMinutes: number
  restMaxMinutes: number
  dailyLimit: number
  warmupDays: number
  warmupStart: number
  hoursEnabled: boolean
  hoursStart: string
  hoursEnd: string
  timezone: string
  typing: boolean
  typingMin: number
  typingMax: number
  markSeen: boolean
  deviceRotation: string
  templateRotation: string
  onlyActive: boolean
  resendWindowDays: number
  retries: number
  retryDelaySeconds: number
  autoPauseFailures: number
  autoPauseOffline: boolean
  autoResumeOnline: boolean
  optOutEnabled: boolean
  stopKeywords: string[]
}

const props = defineProps<{
  sender: SenderSettings
  defaults: SenderSettings
  timezones: string[]
  minIntervalSeconds: number
}>()
const { t } = useTrans()

const form = reactive<SenderSettings>({
  ...props.sender,
  stopKeywords: [...props.sender.stopKeywords],
})
const keywords = ref(form.stopKeywords.join(', '))
const errors = ref<Record<string, string>>({})
const saving = ref(false)

function reset() {
  Object.assign(form, { ...props.defaults, stopKeywords: [...props.defaults.stopKeywords] })
  keywords.value = form.stopKeywords.join(', ')
}

async function save() {
  saving.value = true
  errors.value = {}
  try {
    const payload = {
      ...form,
      stopKeywords: keywords.value
        .split(/[,\n]/)
        .map((k) => k.trim())
        .filter(Boolean),
    }
    for (const key of Object.keys(payload) as (keyof SenderSettings)[]) {
      if (typeof props.defaults[key] === 'number') (payload as any)[key] = Number(payload[key])
    }
    const res = await api.put<{ sender: SenderSettings }>('/app/settings/sender', payload)
    Object.assign(form, res.sender)
    keywords.value = res.sender.stopKeywords.join(', ')
    toast.success(t('settings.saved'))
  } catch (e) {
    const err = e as ApiError
    errors.value = err.fields ?? {}
    toast.error(Object.values(errors.value)[0] ?? err.message)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <MetaHead :title="t('settings.title')" :description="t('settings.description')" />
  <App>
    <form class="flex max-w-4xl flex-col gap-6" @submit.prevent="save">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('settings.title') }}</h2>
          <p class="text-muted-foreground">{{ t('settings.description') }}</p>
        </div>
        <div class="flex gap-2">
          <Button type="button" variant="outline" @click="reset"
            ><RotateCcw class="h-4 w-4" /> {{ t('settings.defaults') }}</Button
          >
          <Button type="submit" :disabled="saving"
            ><Spinner v-if="saving" /><Save v-else class="h-4 w-4" /> {{ t('common.save') }}</Button
          >
        </div>
      </div>

      <!-- pacing -->
      <Card>
        <CardHeader>
          <CardTitle class="text-base">{{ t('settings.pacing.title') }}</CardTitle>
          <CardDescription>{{ t('settings.pacing.desc') }}</CardDescription>
        </CardHeader>
        <CardContent class="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel>{{ t('settings.pacing.interval') }}</FieldLabel>
            <div class="flex items-center gap-2">
              <Input v-model.number="form.intervalMin" type="number" min="1" class="w-24" />
              <span>–</span>
              <Input v-model.number="form.intervalMax" type="number" min="1" class="w-24" />
              <span class="text-sm text-muted-foreground">{{ t('sender.run.seconds') }}</span>
            </div>
            <FieldDescription>{{
              t('settings.pacing.interval_floor', { min: minIntervalSeconds })
            }}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>{{ t('settings.pacing.rest') }}</FieldLabel>
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <span>{{ t('settings.pacing.every') }}</span>
              <Input v-model.number="form.restEvery" type="number" min="0" class="w-20" />
              <span>{{ t('settings.pacing.messages_for') }}</span>
              <Input v-model.number="form.restMinMinutes" type="number" min="0" class="w-16" />
              <span>–</span>
              <Input v-model.number="form.restMaxMinutes" type="number" min="0" class="w-16" />
              <span>{{ t('settings.pacing.minutes') }}</span>
            </div>
            <FieldDescription>{{ t('settings.pacing.rest_help') }}</FieldDescription>
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.typing" /> {{ t('settings.pacing.typing') }}</Label
            >
            <div v-if="form.typing" class="flex items-center gap-2">
              <Input v-model.number="form.typingMin" type="number" min="0" class="w-20" />
              <span>–</span>
              <Input v-model.number="form.typingMax" type="number" min="0" class="w-20" />
              <span class="text-sm text-muted-foreground">{{ t('sender.run.seconds') }}</span>
            </div>
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.markSeen" /> {{ t('settings.pacing.seen') }}</Label
            >
            <FieldDescription>{{ t('settings.pacing.waha_only') }}</FieldDescription>
          </Field>
        </CardContent>
      </Card>

      <!-- limits & schedule -->
      <Card>
        <CardHeader>
          <CardTitle class="text-base">{{ t('settings.limits.title') }}</CardTitle>
          <CardDescription>{{ t('settings.limits.desc') }}</CardDescription>
        </CardHeader>
        <CardContent class="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel for="s-daily">{{ t('settings.limits.daily') }}</FieldLabel>
            <Input
              id="s-daily"
              v-model.number="form.dailyLimit"
              type="number"
              min="1"
              class="w-32"
            />
          </Field>
          <Field>
            <FieldLabel>{{ t('settings.limits.warmup') }}</FieldLabel>
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <span>{{ t('settings.limits.warmup_start') }}</span>
              <Input v-model.number="form.warmupStart" type="number" min="1" class="w-20" />
              <span>{{ t('settings.limits.warmup_over') }}</span>
              <Input v-model.number="form.warmupDays" type="number" min="0" class="w-16" />
              <span>{{ t('settings.limits.days') }}</span>
            </div>
            <FieldDescription>{{ t('settings.limits.warmup_help') }}</FieldDescription>
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.hoursEnabled" /> {{ t('settings.limits.hours') }}</Label
            >
            <div v-if="form.hoursEnabled" class="flex items-center gap-2">
              <Input v-model="form.hoursStart" type="time" class="w-32" />
              <span>–</span>
              <Input v-model="form.hoursEnd" type="time" class="w-32" />
            </div>
          </Field>
          <Field>
            <FieldLabel for="s-tz">{{ t('settings.limits.timezone') }}</FieldLabel>
            <NativeSelect id="s-tz" v-model="form.timezone">
              <NativeSelectOption v-for="tz in timezones" :key="tz" :value="tz">{{
                tz
              }}</NativeSelectOption>
            </NativeSelect>
          </Field>
        </CardContent>
      </Card>

      <!-- rotation & audience -->
      <Card>
        <CardHeader>
          <CardTitle class="text-base">{{ t('settings.rotation.title') }}</CardTitle>
        </CardHeader>
        <CardContent class="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel for="s-dev">{{ t('settings.rotation.device') }}</FieldLabel>
            <NativeSelect id="s-dev" v-model="form.deviceRotation">
              <NativeSelectOption
                v-for="o in ['round_robin', 'random', 'least_used']"
                :key="o"
                :value="o"
              >
                {{ t(`settings.rotation.${o}`) }}
              </NativeSelectOption>
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel for="s-tpl">{{ t('settings.rotation.template') }}</FieldLabel>
            <NativeSelect id="s-tpl" v-model="form.templateRotation">
              <NativeSelectOption v-for="o in ['random', 'sequential']" :key="o" :value="o">
                {{ t(`settings.rotation.${o}`) }}
              </NativeSelectOption>
            </NativeSelect>
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.onlyActive" /> {{ t('settings.audience.only_active') }}</Label
            >
            <FieldDescription>{{ t('settings.audience.only_active_help') }}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel for="s-resend">{{ t('settings.audience.resend') }}</FieldLabel>
            <div class="flex items-center gap-2">
              <Input
                id="s-resend"
                v-model.number="form.resendWindowDays"
                type="number"
                min="0"
                class="w-20"
              />
              <span class="text-sm text-muted-foreground">{{ t('settings.limits.days') }}</span>
            </div>
            <FieldDescription>{{ t('settings.audience.resend_help') }}</FieldDescription>
          </Field>
        </CardContent>
      </Card>

      <!-- failures & opt-out -->
      <Card>
        <CardHeader>
          <CardTitle class="text-base">{{ t('settings.failures.title') }}</CardTitle>
        </CardHeader>
        <CardContent class="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel>{{ t('settings.failures.retries') }}</FieldLabel>
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <Input v-model.number="form.retries" type="number" min="0" max="10" class="w-16" />
              <span>{{ t('settings.failures.times_every') }}</span>
              <Input v-model.number="form.retryDelaySeconds" type="number" min="5" class="w-20" />
              <span>{{ t('sender.run.seconds') }}</span>
            </div>
          </Field>
          <Field>
            <FieldLabel for="s-ap">{{ t('settings.failures.auto_pause') }}</FieldLabel>
            <Input
              id="s-ap"
              v-model.number="form.autoPauseFailures"
              type="number"
              min="0"
              class="w-20"
            />
            <FieldDescription>{{ t('settings.failures.auto_pause_help') }}</FieldDescription>
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.autoPauseOffline" />
              {{ t('settings.failures.pause_offline') }}</Label
            >
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.autoResumeOnline" />
              {{ t('settings.failures.resume_online') }}</Label
            >
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.optOutEnabled" /> {{ t('settings.optout.enabled') }}</Label
            >
            <Input v-if="form.optOutEnabled" v-model="keywords" placeholder="STOP, BERHENTI" />
            <FieldDescription>{{ t('settings.optout.help') }}</FieldDescription>
          </Field>
        </CardContent>
      </Card>
    </form>
  </App>
</template>
