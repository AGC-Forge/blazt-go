<script setup lang="ts">
import { Rocket, Send } from '@lucide/vue'
import { toast } from 'vue-sonner'
import MetaHead from '@/components/MetaHead.vue'
import CampaignCard from '~/components/sender/CampaignCard.vue'
import RecipientsDialog from '~/components/sender/RecipientsDialog.vue'
import RunDialog from '~/components/sender/RunDialog.vue'
import type { Campaign, Option, SenderDevice, TemplateGroupOption } from '~/components/sender/types'
import { api, type ApiError } from '~/composables/useApi'
import { useAlert } from '~/composables/useAlert'
import { useRealtime } from '~/composables/useRealtime'

const props = defineProps<{
  campaigns: Campaign[]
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

const { t } = useTrans()
const alert = useAlert()
const BASE = '/app/sender/campaigns'

const campaigns = ref<Campaign[]>([...props.campaigns])
const busy = ref<Record<string, boolean>>({})
const runOpen = ref(false)
const detailOpen = ref(false)
const selectedId = ref<string | null>(null)
const selected = computed(() => campaigns.value.find((c) => c.id === selectedId.value) ?? null)

const active = computed(() =>
  campaigns.value.filter((c) => ['running', 'paused'].includes(c.status))
)
const history = computed(() =>
  campaigns.value.filter((c) => !['running', 'paused'].includes(c.status))
)

function upsert(campaign: Campaign) {
  const index = campaigns.value.findIndex((c) => c.id === campaign.id)
  if (index === -1) campaigns.value.unshift(campaign)
  // Live events carry no device list: keep the one we have.
  else
    campaigns.value[index] = {
      ...campaigns.value[index],
      ...campaign,
      devices: campaign.devices ?? campaigns.value[index].devices,
    }
}

async function control(campaign: Campaign, action: 'pause' | 'resume' | 'stop') {
  if (action === 'stop') {
    const ok = await alert.alert('warning', t('sender.stop_title', { name: campaign.name }), {
      description: t('sender.stop_desc'),
      confirmLabel: t('sender.stop'),
      cancelLabel: t('common.cancel'),
    })
    if (!ok) return
  }
  busy.value[campaign.id] = true
  try {
    const res = await api.post<{ campaign: Campaign }>(`${BASE}/${campaign.id}/${action}`, {})
    upsert(res.campaign)
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    busy.value[campaign.id] = false
  }
}

async function remove(campaign: Campaign) {
  const ok = await alert.alert('error', t('sender.delete_title', { name: campaign.name }), {
    description: t('sender.delete_desc'),
    confirmLabel: t('common.delete'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await api.del(`${BASE}/${campaign.id}`)
    campaigns.value = campaigns.value.filter((c) => c.id !== campaign.id)
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

function open(campaign: Campaign) {
  selectedId.value = campaign.id
  detailOpen.value = true
}

function onStarted(campaign: Campaign) {
  upsert(campaign)
  toast.success(t('sender.started', { count: campaign.total }))
}

let stop: (() => void) | undefined
onMounted(() => {
  stop = useRealtime().onPersonal((data) => {
    if (data?.type !== 'campaign.updated' || !data.campaign) return
    const before = campaigns.value.find((c) => c.id === data.campaign.id)?.status
    upsert(data.campaign)
    if (before && before !== data.campaign.status) {
      if (data.campaign.status === 'completed')
        toast.success(t('sender.completed', { name: data.campaign.name }))
      if (data.campaign.status === 'paused' && data.campaign.pauseReason !== 'manual') {
        toast.warning(t('sender.auto_paused', { name: data.campaign.name }), {
          description: t(`sender.reason.${data.campaign.pauseReason}`),
        })
      }
    }
  })
})
onBeforeUnmount(() => stop?.())
</script>

<template>
  <MetaHead :title="t('sender.title')" :description="t('sender.description')" />
  <App>
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('sender.title') }}</h2>
          <p class="text-muted-foreground">{{ t('sender.description') }}</p>
        </div>
        <Button @click="runOpen = true"
          ><Rocket class="h-4 w-4" /> {{ t('sender.run.button') }}</Button
        >
      </div>

      <section class="flex flex-col gap-3">
        <h3 class="text-sm font-semibold">{{ t('sender.active') }}</h3>
        <div v-if="active.length" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <CampaignCard
            v-for="c in active"
            :key="c.id"
            :campaign="c"
            :busy="busy[c.id]"
            @open="open(c)"
            @pause="control(c, 'pause')"
            @resume="control(c, 'resume')"
            @stop="control(c, 'stop')"
          />
        </div>
        <Empty v-else class="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Send /></EmptyMedia>
            <EmptyTitle>{{ t('sender.empty_title') }}</EmptyTitle>
            <EmptyDescription>{{ t('sender.empty_desc') }}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button @click="runOpen = true"
              ><Rocket class="h-4 w-4" /> {{ t('sender.run.button') }}</Button
            >
          </EmptyContent>
        </Empty>
      </section>

      <section v-if="history.length" class="flex flex-col gap-3">
        <h3 class="text-sm font-semibold">{{ t('sender.history') }}</h3>
        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <CampaignCard
            v-for="c in history"
            :key="c.id"
            :campaign="c"
            :busy="busy[c.id]"
            @open="open(c)"
            @remove="remove(c)"
          />
        </div>
      </section>
    </div>

    <RunDialog
      v-model:open="runOpen"
      :devices="devices"
      :contact-groups="contactGroups"
      :template-groups="templateGroups"
      :defaults="defaults"
      @started="onStarted"
    />
    <RecipientsDialog v-model:open="detailOpen" :campaign="selected" />
  </App>
</template>
