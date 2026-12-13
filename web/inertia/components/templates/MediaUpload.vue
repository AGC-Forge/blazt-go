<script setup lang="ts">
import { FileText, ImageUp, Trash2 } from '@lucide/vue'
import { api, ApiError } from '~/composables/useApi'
import type { MediaInfo, MediaRule } from './types'
import { formatBytes } from './types'

/** Picks a file and uploads it straight to MinIO through a presigned URL. */
const props = defineProps<{ rules: MediaRule[] }>()
const media = defineModel<MediaInfo | null>({ default: null })
const { t } = useTrans()

const input = ref<HTMLInputElement | null>(null)
const progress = ref<number | null>(null)
const error = ref<string | null>(null)
const dragging = ref(false)

const accept = computed(() => props.rules.map((r) => r.mime).join(','))
const limits = computed(() => {
  const byKind = new Map<string, number>()
  for (const r of props.rules) byKind.set(r.kind, Math.max(byKind.get(r.kind) ?? 0, r.maxBytes))
  return [...byKind]
    .map(([kind, max]) => `${t(`templates.media.kind.${kind}`)} ${formatBytes(max)}`)
    .join(' · ')
})

function put(url: string, file: File) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress.value = Math.round((e.loaded / e.total) * 100)
    }
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)))
    xhr.onerror = () => reject(new Error('network'))
    xhr.send(file)
  })
}

async function upload(file: File) {
  error.value = null
  const rule = props.rules.find((r) => r.mime === file.type)
  if (!rule) return (error.value = t('templates.errors.unsupported_type'))
  if (file.size > rule.maxBytes) {
    return (error.value = t('templates.errors.too_large_size', {
      size: formatBytes(rule.maxBytes),
    }))
  }
  progress.value = 0
  try {
    const res = await api.post<{ id: string; uploadUrl: string }>('/app/tools/templates/uploads', {
      name: file.name,
      mime: file.type,
      size: file.size,
    })
    await put(res.uploadUrl, file)
    const done = await api.post<{ media: MediaInfo }>(
      `/app/tools/templates/uploads/${res.id}/complete`,
      {}
    )
    media.value = done.media
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('templates.errors.upload_failed')
  } finally {
    progress.value = null
    if (input.value) input.value.value = ''
  }
}

function onFiles(files: FileList | null | undefined) {
  const file = files?.[0]
  if (file) upload(file)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div v-if="media" class="flex items-center gap-3 rounded-lg border p-2">
      <img
        v-if="media.kind === 'image'"
        :src="media.url"
        alt=""
        class="h-14 w-14 rounded object-cover"
      />
      <video
        v-else-if="media.kind === 'video'"
        :src="media.url"
        class="h-14 w-14 rounded object-cover"
        muted
      />
      <FileText v-else class="h-10 w-10 text-red-500" />
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium">{{ media.name }}</p>
        <p class="text-xs text-muted-foreground">{{ formatBytes(media.size) }}</p>
      </div>
      <Button type="button" size="sm" variant="outline" @click="input?.click()">{{
        t('templates.media.replace')
      }}</Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        :aria-label="t('common.delete')"
        @click="media = null"
      >
        <Trash2 class="h-4 w-4" />
      </Button>
    </div>
    <button
      v-else
      type="button"
      class="flex flex-col items-center gap-1 rounded-lg border border-dashed p-6 text-sm text-muted-foreground transition-colors hover:bg-muted/50"
      :class="dragging ? 'border-primary bg-primary/5' : ''"
      :disabled="progress !== null"
      @click="input?.click()"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="((dragging = false), onFiles($event.dataTransfer?.files))"
    >
      <ImageUp class="h-6 w-6" />
      <span class="font-medium text-foreground">{{ t('templates.media.choose') }}</span>
      <span class="text-xs">{{ limits }}</span>
    </button>
    <Progress v-if="progress !== null" :model-value="progress" />
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <input
      ref="input"
      type="file"
      class="hidden"
      :accept="accept"
      @change="onFiles(($event.target as HTMLInputElement).files)"
    />
  </div>
</template>
