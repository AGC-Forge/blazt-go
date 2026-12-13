<script setup lang="ts">
import {
  ArrowLeft,
  Copy,
  EllipsisVertical,
  FileStack,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
} from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Link } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'
import GroupDialog from '~/components/contacts/GroupDialog.vue'
import TemplateDialog from '~/components/templates/TemplateDialog.vue'
import WhatsAppPreview from '~/components/templates/WhatsAppPreview.vue'
import type {
  MediaRule,
  MessageTemplate,
  TemplateGroup,
  WabaTemplate,
} from '~/components/templates/types'
import { api, type ApiError } from '~/composables/useApi'
import { useAlert } from '~/composables/useAlert'
import { renderMessage } from '~/lib/message_render'
import { timeAgo } from '~/lib/time'

const props = defineProps<{
  groups: TemplateGroup[]
  groupId: string | null
  templates: MessageTemplate[]
  metaDevices: { id: string; name: string; status: string }[]
  wabaTemplates: WabaTemplate[]
  mediaRules: MediaRule[]
}>()

const { t, currentLocale } = useTrans()
const alert = useAlert()
const BASE = '/app/tools/templates'

const groups = ref<TemplateGroup[]>([...props.groups])
const templates = ref<MessageTemplate[]>([...props.templates])
const waba = ref<WabaTemplate[]>([...props.wabaTemplates])
watch(
  () => props.groups,
  (v) => (groups.value = [...v])
)
watch(
  () => props.templates,
  (v) => (templates.value = [...v])
)

const current = computed(() => groups.value.find((g) => g.id === props.groupId) ?? null)

function selectGroup(id: string) {
  router.get(
    BASE,
    { group: id },
    { preserveState: true, preserveScroll: true, only: ['groupId', 'templates'] }
  )
}

// --- groups ---------------------------------------------------------------------
const groupOpen = ref(false)
const editingGroup = ref<TemplateGroup | null>(null)

function openGroup(group: TemplateGroup | null) {
  editingGroup.value = group
  groupOpen.value = true
}

function onGroupSaved(group: TemplateGroup) {
  const index = groups.value.findIndex((g) => g.id === group.id)
  if (index === -1) {
    groups.value = [...groups.value, group].sort((a, b) => a.name.localeCompare(b.name))
    selectGroup(group.id)
  } else {
    groups.value[index] = { ...groups.value[index], ...group }
  }
}

async function removeGroup(group: TemplateGroup) {
  const ok = await alert.alert('error', t('templates.group.delete_title', { name: group.name }), {
    description: t('templates.group.delete_desc', { count: group.count }),
    confirmLabel: t('common.delete'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await api.del(`${BASE}/groups/${group.id}`)
    router.get(BASE, {}, { preserveScroll: true })
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

// --- templates ------------------------------------------------------------------
const dialogOpen = ref(false)
const editing = ref<MessageTemplate | null>(null)

function openTemplate(template: MessageTemplate | null) {
  editing.value = template
  dialogOpen.value = true
}

function bumpCount(groupId: string, by: number) {
  const group = groups.value.find((g) => g.id === groupId)
  if (group) group.count = Math.max(0, group.count + by)
}

function onSaved(template: MessageTemplate) {
  const index = templates.value.findIndex((x) => x.id === template.id)
  const before = index === -1 ? null : templates.value[index]
  if (before && before.groupId !== template.groupId) {
    bumpCount(before.groupId, -1)
    bumpCount(template.groupId, 1)
  } else if (!before) {
    bumpCount(template.groupId, 1)
  }
  if (template.groupId !== props.groupId) {
    templates.value = templates.value.filter((x) => x.id !== template.id)
  } else if (index === -1) {
    templates.value.push(template)
  } else {
    templates.value[index] = template
  }
  toast.success(t('templates.saved'))
}

async function duplicate(template: MessageTemplate) {
  try {
    const res = await api.post<{ template: MessageTemplate }>(
      `${BASE}/${template.id}/duplicate`,
      {}
    )
    templates.value.push(res.template)
    bumpCount(template.groupId, 1)
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

async function remove(template: MessageTemplate) {
  const ok = await alert.alert('error', t('templates.delete_title', { name: template.name }), {
    description: t('templates.delete_desc'),
    confirmLabel: t('common.delete'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await api.del(`${BASE}/${template.id}`)
    templates.value = templates.value.filter((x) => x.id !== template.id)
    bumpCount(template.groupId, -1)
  } catch (e) {
    toast.error((e as ApiError).message)
  }
}

// --- card previews --------------------------------------------------------------
const sample = { name: 'Budi', phone: '+6281234567890' }

function cardPreview(template: MessageTemplate) {
  if (template.type === 'poll') return { poll: template.poll }
  if (template.type === 'waba') {
    const w = waba.value.find((x) => x.id === template.wabaTemplateId)
    if (!w) return { text: t('templates.waba.missing') }
    const part = (kind: string) => w.components.find((c) => c.type === kind)
    const fill = (text: string | undefined, values: string[] = []) =>
      (text ?? '').replace(/\{\{\s*(\d+)\s*\}\}/g, (m, n: string) =>
        values[Number(n) - 1] ? renderMessage(values[Number(n) - 1], sample) : m
      )
    return {
      header:
        part('HEADER')?.format === 'TEXT'
          ? fill(part('HEADER')?.text, template.wabaParams?.header)
          : null,
      headerFormat: part('HEADER')?.format ?? null,
      text: fill(part('BODY')?.text, template.wabaParams?.body),
      footer: part('FOOTER')?.text ?? null,
      buttons: part('BUTTONS')?.buttons ?? [],
    }
  }
  return {
    text: template.body ? renderMessage(template.body, sample) : null,
    media: template.media,
  }
}

const typeClass: Record<string, string> = {
  text: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
  media: 'bg-violet-500/15 text-violet-700 dark:text-violet-400',
  poll: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  waba: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
}
</script>

<template>
  <MetaHead :title="t('templates.title')" :description="t('templates.description')" />
  <App>
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/app/tools"
            class="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft class="h-4 w-4" /> {{ t('tools.title') }}
          </Link>
          <h2 class="text-2xl font-bold sm:text-3xl">{{ t('templates.title') }}</h2>
          <p class="text-muted-foreground">{{ t('templates.description') }}</p>
        </div>
        <Button :disabled="!groups.length" @click="openTemplate(null)">
          <Plus class="h-4 w-4" /> {{ t('templates.new') }}
        </Button>
      </div>

      <div class="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <!-- groups -->
        <aside class="flex flex-col gap-1">
          <div class="mb-1 flex items-center justify-between">
            <span class="text-sm font-semibold">{{ t('templates.groups') }}</span>
            <Button
              size="icon"
              variant="ghost"
              class="h-8 w-8"
              :aria-label="t('contacts.group.new')"
              @click="openGroup(null)"
            >
              <FolderPlus class="h-4 w-4" />
            </Button>
          </div>
          <div
            v-for="g in groups"
            :key="g.id"
            class="group flex items-center gap-1 rounded-md text-sm"
            :class="g.id === groupId ? 'bg-muted font-medium' : 'hover:bg-muted/50'"
          >
            <button
              type="button"
              class="flex min-w-0 flex-1 items-center justify-between px-2 py-1.5 text-left"
              @click="selectGroup(g.id)"
            >
              <span class="truncate">{{ g.name }}</span>
              <span class="text-xs tabular-nums text-muted-foreground">{{ g.count }}</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button
                  size="icon"
                  variant="ghost"
                  class="h-7 w-7 opacity-60 group-hover:opacity-100"
                  :aria-label="t('common.actions')"
                >
                  <EllipsisVertical class="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem @click="openGroup(g)"
                  ><Pencil class="h-4 w-4" /> {{ t('contacts.group.rename') }}</DropdownMenuItem
                >
                <DropdownMenuItem variant="destructive" @click="removeGroup(g)">
                  <Trash2 class="h-4 w-4" /> {{ t('common.delete') }}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <p class="mt-2 text-xs text-muted-foreground">{{ t('templates.groups_help') }}</p>
        </aside>

        <!-- templates -->
        <section class="flex flex-col gap-4">
          <Empty v-if="!groups.length" class="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon"><FileStack /></EmptyMedia>
              <EmptyTitle>{{ t('templates.no_groups_title') }}</EmptyTitle>
              <EmptyDescription>{{ t('templates.no_groups_desc') }}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button @click="openGroup(null)"
                ><FolderPlus class="h-4 w-4" /> {{ t('contacts.group.new') }}</Button
              >
            </EmptyContent>
          </Empty>

          <template v-else>
            <div v-if="current" class="flex items-baseline gap-2">
              <h3 class="font-semibold">{{ current.name }}</h3>
              <span v-if="current.description" class="truncate text-sm text-muted-foreground">{{
                current.description
              }}</span>
            </div>

            <Empty v-if="!templates.length" class="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon"><FileStack /></EmptyMedia>
                <EmptyTitle>{{ t('templates.empty_title') }}</EmptyTitle>
                <EmptyDescription>{{ t('templates.empty_desc') }}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button @click="openTemplate(null)"
                  ><Plus class="h-4 w-4" /> {{ t('templates.new') }}</Button
                >
              </EmptyContent>
            </Empty>

            <div v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Card v-for="tpl in templates" :key="tpl.id" class="gap-3 py-4">
                <CardContent class="flex flex-col gap-3 px-4">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <p class="truncate font-medium">{{ tpl.name }}</p>
                      <p class="text-xs text-muted-foreground">
                        {{ timeAgo(tpl.updatedAt, currentLocale) }}
                      </p>
                    </div>
                    <span
                      class="shrink-0 rounded-md px-2 py-0.5 text-xs font-medium"
                      :class="typeClass[tpl.type]"
                    >
                      {{ t(`templates.type.${tpl.type}`) }}
                    </span>
                  </div>
                  <div class="max-h-80 overflow-hidden">
                    <WhatsAppPreview v-bind="cardPreview(tpl)" />
                  </div>
                  <div class="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                    <Button
                      size="xs"
                      variant="default"
                      class="flex-1 rounded-e-none focus:z-10"
                      @click="openTemplate(tpl)"
                    >
                      <Pencil class="h-3.5 w-3.5 shrink-0" />
                      <span class="truncate">{{ t('common.edit') }}</span>
                    </Button>

                    <Button
                      size="xs"
                      variant="outline"
                      class="flex-1 rounded-none focus:z-10"
                      @click="duplicate(tpl)"
                    >
                      <Copy class="h-3.5 w-3.5 shrink-0" />
                      <span class="truncate">{{ t('templates.duplicate') }}</span>
                    </Button>

                    <Button
                      size="xs"
                      variant="destructive"
                      class="shrink-0 rounded-s-none focus:z-10"
                      :aria-label="t('common.delete')"
                      @click="remove(tpl)"
                    >
                      <Trash2 class="h-4 w-4" />
                      <span class="truncate">{{ t('common.delete') }}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </template>
        </section>
      </div>
    </div>

    <GroupDialog
      v-model:open="groupOpen"
      :group="editingGroup"
      endpoint="/app/tools/templates/groups"
      @saved="onGroupSaved"
    />
    <TemplateDialog
      v-model:open="dialogOpen"
      :template="editing"
      :group-id="groupId"
      :groups="groups"
      :rules="mediaRules"
      :waba-templates="waba"
      :meta-devices="metaDevices"
      @saved="onSaved"
      @synced="(list) => (waba = list)"
    />
  </App>
</template>
