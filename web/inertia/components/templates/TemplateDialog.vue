<script setup lang="ts">
import {
  BarChart3,
  Image,
  MessageSquareText,
  Plus,
  RefreshCw,
  Shuffle,
  Sparkles,
  X,
} from '@lucide/vue'
import { api, type ApiError } from '~/composables/useApi'
import { lintMessage, renderMessage } from '~/lib/message_render'
import MediaUpload from './MediaUpload.vue'
import WhatsAppPreview from './WhatsAppPreview.vue'
import type {
  MediaInfo,
  MediaRule,
  MessageTemplate,
  TemplateGroup,
  TemplateType,
  WabaTemplate,
} from './types'
import { placeholderCount } from './types'

const props = defineProps<{
  template?: MessageTemplate | null
  groupId: string | null
  groups: TemplateGroup[]
  rules: MediaRule[]
  wabaTemplates: WabaTemplate[]
  metaDevices: { id: string; name: string }[]
}>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [template: MessageTemplate]; synced: [list: WabaTemplate[]] }>()
const { t } = useTrans()

const type = ref<TemplateType>('text')
const form = reactive({
  groupId: '',
  name: '',
  body: '',
  pollQuestion: '',
  pollOptions: ['', ''] as string[],
  pollMultiple: false,
  wabaTemplateId: '',
  header: [] as string[],
  wabaBody: [] as string[],
})
const media = ref<MediaInfo | null>(null)
const errors = ref<Record<string, string>>({})
const error = ref<string | null>(null)
const saving = ref(false)
const syncing = ref(false)
const seed = ref(0)
const bodyRef = ref<{ $el?: HTMLTextAreaElement } | null>(null)

const sample = reactive({ name: 'Budi', phone: '+6281234567890' })

watch(open, (isOpen) => {
  if (!isOpen) return
  const tpl = props.template
  type.value = (tpl?.type as TemplateType) ?? 'text'
  form.groupId = tpl?.groupId ?? props.groupId ?? props.groups[0]?.id ?? ''
  form.name = tpl?.name ?? ''
  form.body = tpl?.body ?? ''
  form.pollQuestion = tpl?.poll?.question ?? ''
  form.pollOptions = tpl?.poll?.options?.length ? [...tpl.poll.options] : ['', '']
  form.pollMultiple = tpl?.poll?.multiple ?? false
  form.wabaTemplateId = tpl?.wabaTemplateId ?? ''
  form.header = [...(tpl?.wabaParams?.header ?? [])]
  form.wabaBody = [...(tpl?.wabaParams?.body ?? [])]
  media.value = tpl?.media ?? null
  errors.value = {}
  error.value = null
})

// --- WABA ---------------------------------------------------------------------
const waba = computed(() => props.wabaTemplates.find((w) => w.id === form.wabaTemplateId) ?? null)
const wabaPart = (kind: string) => waba.value?.components.find((c) => c.type === kind)
const headerCount = computed(() => placeholderCount(wabaPart('HEADER')?.text))
const bodyCount = computed(() => placeholderCount(wabaPart('BODY')?.text))
watch([headerCount, bodyCount], ([h, b]) => {
  form.header = Array.from({ length: h }, (_, i) => form.header[i] ?? '')
  form.wabaBody = Array.from({ length: b }, (_, i) => form.wabaBody[i] ?? (i === 0 ? '{name}' : ''))
})

function fillPlaceholders(text: string | undefined, values: string[]) {
  return (text ?? '').replace(/\{\{\s*(\d+)\s*\}\}/g, (match, n: string) => {
    const value = values[Number(n) - 1]
    return value ? renderMessage(value, sample) : match
  })
}

async function syncWaba(channelId: string) {
  syncing.value = true
  error.value = null
  try {
    const res = await api.post<{ count: number; wabaTemplates: WabaTemplate[] }>(
      '/app/tools/templates/waba/sync',
      { channelId }
    )
    emit('synced', res.wabaTemplates)
  } catch (e) {
    error.value = (e as ApiError).message
  } finally {
    syncing.value = false
  }
}

// --- body helpers ---------------------------------------------------------------
function insert(snippet: string) {
  const el = bodyRef.value?.$el
  const start = el?.selectionStart ?? form.body.length
  const end = el?.selectionEnd ?? form.body.length
  form.body = form.body.slice(0, start) + snippet + form.body.slice(end)
  nextTick(() => {
    el?.focus()
    el?.setSelectionRange(start + snippet.length, start + snippet.length)
  })
}

const issues = computed(() => lintMessage(form.body))
const bodyLimit = computed(() => (type.value === 'media' ? 1024 : 4096))

// --- preview ----------------------------------------------------------------------
const preview = computed(() => {
  void seed.value // re-roll spintax
  const random = Math.random
  if (type.value === 'waba') {
    return {
      header:
        wabaPart('HEADER')?.format === 'TEXT'
          ? fillPlaceholders(wabaPart('HEADER')?.text, form.header)
          : null,
      headerFormat: wabaPart('HEADER')?.format ?? null,
      text: fillPlaceholders(wabaPart('BODY')?.text, form.wabaBody),
      footer: wabaPart('FOOTER')?.text ?? null,
      buttons: wabaPart('BUTTONS')?.buttons ?? [],
    }
  }
  if (type.value === 'poll') {
    return {
      poll: {
        question: renderMessage(form.pollQuestion, sample, random),
        options: form.pollOptions,
        multiple: form.pollMultiple,
      },
    }
  }
  return {
    text: form.body ? renderMessage(form.body, sample, random) : null,
    media: type.value === 'media' ? media.value : null,
  }
})

// --- save -----------------------------------------------------------------------
async function submit() {
  saving.value = true
  errors.value = {}
  error.value = null
  const payload = {
    groupId: form.groupId,
    name: form.name,
    type: type.value,
    body: type.value === 'text' || type.value === 'media' ? form.body : null,
    mediaFileId: type.value === 'media' ? (media.value?.id ?? null) : null,
    poll:
      type.value === 'poll'
        ? { question: form.pollQuestion, options: form.pollOptions, multiple: form.pollMultiple }
        : null,
    wabaTemplateId: type.value === 'waba' ? form.wabaTemplateId || null : null,
    wabaParams: type.value === 'waba' ? { header: form.header, body: form.wabaBody } : null,
  }
  try {
    const res = props.template
      ? await api.patch<{ template: MessageTemplate }>(
          `/app/tools/templates/${props.template.id}`,
          payload
        )
      : await api.post<{ template: MessageTemplate }>('/app/tools/templates', payload)
    open.value = false
    emit('saved', res.template)
  } catch (e) {
    const err = e as ApiError
    errors.value = err.fields ?? {}
    if (!Object.keys(errors.value).length) error.value = err.message
  } finally {
    saving.value = false
  }
}

const types = [
  { key: 'text', icon: MessageSquareText },
  { key: 'media', icon: Image },
  { key: 'poll', icon: BarChart3 },
  { key: 'waba', icon: Sparkles },
] as const
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
      <DialogHeader>
        <DialogTitle>{{ template ? t('templates.edit') : t('templates.new') }}</DialogTitle>
        <DialogDescription>{{ t('templates.dialog_desc') }}</DialogDescription>
      </DialogHeader>

      <form class="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]" @submit.prevent="submit">
        <FieldGroup>
          <div class="grid grid-cols-2 gap-1 sm:grid-cols-4">
            <Button
              v-for="item in types"
              :key="item.key"
              type="button"
              size="sm"
              :variant="type === item.key ? 'default' : 'outline'"
              @click="type = item.key"
            >
              <component :is="item.icon" class="h-4 w-4" /> {{ t(`templates.type.${item.key}`) }}
            </Button>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel for="tpl-name">{{ t('templates.field.name') }}</FieldLabel>
              <Input
                id="tpl-name"
                v-model="form.name"
                required
                maxlength="100"
                :placeholder="t('templates.field.name_ph')"
              />
              <FieldError v-if="errors.name">{{ errors.name }}</FieldError>
            </Field>
            <Field>
              <FieldLabel for="tpl-group">{{ t('templates.field.group') }}</FieldLabel>
              <NativeSelect id="tpl-group" v-model="form.groupId">
                <NativeSelectOption v-for="g in groups" :key="g.id" :value="g.id">{{
                  g.name
                }}</NativeSelectOption>
              </NativeSelect>
            </Field>
          </div>

          <!-- media -->
          <Field v-if="type === 'media'">
            <FieldLabel>{{ t('templates.field.media') }}</FieldLabel>
            <MediaUpload v-model="media" :rules="rules" />
            <FieldError v-if="errors.mediaFileId">{{ errors.mediaFileId }}</FieldError>
          </Field>

          <!-- text / caption -->
          <Field v-if="type === 'text' || type === 'media'">
            <div class="flex items-center justify-between">
              <FieldLabel for="tpl-body">
                {{ type === 'media' ? t('templates.field.caption') : t('templates.field.body') }}
              </FieldLabel>
              <span
                class="text-xs tabular-nums text-muted-foreground"
                :class="form.body.length > bodyLimit ? 'text-destructive' : ''"
              >
                {{ form.body.length }}/{{ bodyLimit }}
              </span>
            </div>
            <div class="flex flex-wrap gap-1">
              <Button type="button" size="sm" variant="secondary" @click="insert('{name}')"
                >{name}</Button
              >
              <Button type="button" size="sm" variant="secondary" @click="insert('{phone}')"
                >{phone}</Button
              >
              <Button
                type="button"
                size="sm"
                variant="secondary"
                @click="insert('{Halo|Hai|Selamat siang}')"
              >
                <Shuffle class="h-3.5 w-3.5" /> {{ t('templates.spintax') }}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                class="font-bold"
                @click="insert('*teks*')"
                >B</Button
              >
              <Button
                type="button"
                size="sm"
                variant="ghost"
                class="italic"
                @click="insert('_teks_')"
                >I</Button
              >
              <Button
                type="button"
                size="sm"
                variant="ghost"
                class="line-through"
                @click="insert('~teks~')"
                >S</Button
              >
            </div>
            <Textarea
              id="tpl-body"
              ref="bodyRef"
              v-model="form.body"
              rows="8"
              class="font-mono text-sm"
              :placeholder="t('templates.field.body_ph')"
            />
            <FieldDescription>{{ t('templates.body_help') }}</FieldDescription>
            <FieldError v-if="errors.body">{{ errors.body }}</FieldError>
            <p v-else-if="issues.length" class="text-sm text-amber-600 dark:text-amber-400">
              {{ t(`templates.errors.${issues[0]}`) }}
            </p>
          </Field>

          <!-- poll -->
          <template v-if="type === 'poll'">
            <Field>
              <FieldLabel for="tpl-q">{{ t('templates.poll.question') }}</FieldLabel>
              <Input id="tpl-q" v-model="form.pollQuestion" maxlength="255" />
            </Field>
            <Field>
              <FieldLabel>{{ t('templates.poll.options') }}</FieldLabel>
              <div v-for="(_, i) in form.pollOptions" :key="i" class="flex gap-2">
                <Input
                  v-model="form.pollOptions[i]"
                  maxlength="100"
                  :placeholder="t('templates.poll.option', { n: i + 1 })"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  :disabled="form.pollOptions.length <= 2"
                  :aria-label="t('common.delete')"
                  @click="form.pollOptions.splice(i, 1)"
                >
                  <X class="h-4 w-4" />
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                class="w-fit"
                :disabled="form.pollOptions.length >= 12"
                @click="form.pollOptions.push('')"
              >
                <Plus class="h-4 w-4" /> {{ t('templates.poll.add_option') }}
              </Button>
              <Label class="flex items-center gap-2 font-normal">
                <Switch v-model="form.pollMultiple" /> {{ t('templates.poll.multiple') }}
              </Label>
              <FieldDescription>{{ t('templates.poll.help') }}</FieldDescription>
              <FieldError v-if="errors.poll">{{ errors.poll }}</FieldError>
            </Field>
          </template>

          <!-- WABA -->
          <template v-if="type === 'waba'">
            <Alert v-if="!metaDevices.length">
              <AlertDescription>{{ t('templates.waba.no_device') }}</AlertDescription>
            </Alert>
            <template v-else>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm text-muted-foreground">{{
                  t('templates.waba.sync_from')
                }}</span>
                <Button
                  v-for="d in metaDevices"
                  :key="d.id"
                  type="button"
                  size="sm"
                  variant="outline"
                  :disabled="syncing"
                  @click="syncWaba(d.id)"
                >
                  <RefreshCw class="h-4 w-4" :class="syncing ? 'animate-spin' : ''" /> {{ d.name }}
                </Button>
              </div>
              <Field>
                <FieldLabel for="tpl-waba">{{ t('templates.waba.template') }}</FieldLabel>
                <NativeSelect id="tpl-waba" v-model="form.wabaTemplateId">
                  <NativeSelectOption value="" disabled>{{
                    t('templates.waba.choose')
                  }}</NativeSelectOption>
                  <NativeSelectOption v-for="w in wabaTemplates" :key="w.id" :value="w.id">
                    {{ w.name }} ({{ w.language }}) · {{ w.status }}
                  </NativeSelectOption>
                </NativeSelect>
                <FieldDescription v-if="!wabaTemplates.length">{{
                  t('templates.waba.empty')
                }}</FieldDescription>
                <p
                  v-else-if="waba && waba.status !== 'APPROVED'"
                  class="text-sm text-amber-600 dark:text-amber-400"
                >
                  {{ t('templates.waba.not_approved') }}
                </p>
                <FieldError v-if="errors.wabaTemplateId">{{ errors.wabaTemplateId }}</FieldError>
              </Field>
              <Field v-for="(_, i) in form.header" :key="`h${i}`">
                <FieldLabel>{{ t('templates.waba.header_param', { n: i + 1 }) }}</FieldLabel>
                <Input v-model="form.header[i]" placeholder="{name}" />
              </Field>
              <Field v-for="(_, i) in form.wabaBody" :key="`b${i}`">
                <FieldLabel>{{ t('templates.waba.body_param', { n: i + 1 }) }}</FieldLabel>
                <Input v-model="form.wabaBody[i]" placeholder="{name}" />
              </Field>
              <FieldDescription v-if="form.header.length || form.wabaBody.length">
                {{ t('templates.waba.params_help') }}
              </FieldDescription>
              <FieldError v-if="errors.wabaParams">{{ errors.wabaParams }}</FieldError>
            </template>
          </template>

          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        </FieldGroup>

        <!-- preview -->
        <div class="flex flex-col gap-3">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium">{{ t('templates.preview.title') }}</span>
            <Button type="button" size="sm" variant="ghost" @click="seed++">
              <Shuffle class="h-4 w-4" /> {{ t('templates.preview.reroll') }}
            </Button>
          </div>
          <WhatsAppPreview v-bind="preview" />
          <div class="grid grid-cols-2 gap-2">
            <Input
              v-model="sample.name"
              :aria-label="t('templates.preview.sample_name')"
              :placeholder="t('templates.preview.sample_name')"
            />
            <Input
              v-model="sample.phone"
              :aria-label="t('templates.preview.sample_phone')"
              :placeholder="t('templates.preview.sample_phone')"
            />
          </div>
          <p class="text-xs text-muted-foreground">{{ t('templates.preview.help') }}</p>
        </div>

        <DialogFooter class="md:col-span-2">
          <Button type="button" variant="outline" @click="open = false">{{
            t('common.cancel')
          }}</Button>
          <Button type="submit" :disabled="saving || !form.groupId">
            <Spinner v-if="saving" /> {{ t('common.save') }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
