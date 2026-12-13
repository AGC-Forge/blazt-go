<script setup lang="ts">
import { ArrowLeft, RotateCcw, Save } from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import { toast } from 'vue-sonner'
import MetaHead from '@/components/MetaHead.vue'
import { api, type ApiError } from '~/composables/useApi'
import { useAlert } from '~/composables/useAlert'

type Quota = { devices: number; contacts: number; activeCampaigns: number; messagesPerDay: number }
type Settings = {
  registrationOpen: boolean
  maintenance: boolean
  maintenanceMessage: string
  minIntervalSeconds: number
  quota: Quota
  validationRetentionDays: number
}

const props = defineProps<{ settings: Settings; defaults: Settings }>()
const { t } = useTrans()
const alert = useAlert()
const KEYS = ['devices', 'contacts', 'activeCampaigns', 'messagesPerDay'] as const

const form = reactive<Settings>(JSON.parse(JSON.stringify(props.settings)))
const saving = ref(false)

function reset() {
  Object.assign(form, JSON.parse(JSON.stringify(props.defaults)))
}

async function save() {
  if (form.maintenance && !props.settings.maintenance) {
    const ok = await alert.alert('warning', t('admin.settings.maintenance_confirm'), {
      description: t('admin.settings.maintenance_confirm_desc'),
      confirmLabel: t('admin.settings.maintenance_on'),
      cancelLabel: t('common.cancel'),
    })
    if (!ok) return
  }
  saving.value = true
  try {
    const payload = {
      ...form,
      minIntervalSeconds: Number(form.minIntervalSeconds),
      validationRetentionDays: Number(form.validationRetentionDays),
      quota: Object.fromEntries(KEYS.map((k) => [k, Number(form.quota[k])])),
    }
    const res = await api.put<{ settings: Settings }>('/app/admin/settings', payload)
    Object.assign(form, res.settings)
    toast.success(t('settings.saved'))
  } catch (e) {
    const err = e as ApiError
    toast.error(Object.values(err.fields ?? {})[0] ?? err.message)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <MetaHead :title="t('admin.settings')" />
  <App>
    <form class="flex flex-col gap-6" @submit.prevent="save">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/app/admin"
            class="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft class="h-4 w-4" /> {{ t('admin.title') }}
          </Link>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('admin.settings') }}</h2>
          <p class="text-muted-foreground">{{ t('admin.settings.description') }}</p>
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

      <Card>
        <CardHeader>
          <CardTitle class="text-base">{{ t('admin.settings.access') }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-5">
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.registrationOpen" />
              {{ t('admin.settings.registration') }}</Label
            >
            <FieldDescription>{{ t('admin.settings.registration_help') }}</FieldDescription>
          </Field>
          <Field>
            <Label class="flex items-center gap-2 font-normal"
              ><Switch v-model="form.maintenance" /> {{ t('admin.settings.maintenance') }}</Label
            >
            <FieldDescription>{{ t('admin.settings.maintenance_help') }}</FieldDescription>
            <Textarea
              v-if="form.maintenance"
              v-model="form.maintenanceMessage"
              maxlength="500"
              rows="2"
              :placeholder="t('maintenance.default')"
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle class="text-base">{{ t('admin.settings.quota') }}</CardTitle>
          <CardDescription>{{ t('admin.settings.quota_help') }}</CardDescription>
        </CardHeader>
        <CardContent class="grid gap-4 sm:grid-cols-2">
          <Field v-for="k in KEYS" :key="k">
            <FieldLabel :for="`gq-${k}`">{{ t(`admin.quota.${k}`) }}</FieldLabel>
            <Input
              :id="`gq-${k}`"
              v-model.number="form.quota[k]"
              type="number"
              min="0"
              class="w-40"
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle class="text-base">{{ t('admin.settings.sending') }}</CardTitle>
        </CardHeader>
        <CardContent class="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel for="g-min">{{ t('admin.settings.min_interval') }}</FieldLabel>
            <div class="flex items-center gap-2">
              <Input
                id="g-min"
                v-model.number="form.minIntervalSeconds"
                type="number"
                min="1"
                class="w-28"
              />
              <span class="text-sm text-muted-foreground">{{ t('sender.run.seconds') }}</span>
            </div>
            <FieldDescription>{{ t('admin.settings.min_interval_help') }}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel for="g-ret">{{ t('admin.settings.retention') }}</FieldLabel>
            <div class="flex items-center gap-2">
              <Input
                id="g-ret"
                v-model.number="form.validationRetentionDays"
                type="number"
                min="1"
                class="w-28"
              />
              <span class="text-sm text-muted-foreground">{{ t('settings.limits.days') }}</span>
            </div>
            <FieldDescription>{{ t('admin.settings.retention_help') }}</FieldDescription>
          </Field>
        </CardContent>
      </Card>
    </form>
  </App>
</template>
