<script setup lang="ts">
import { BarChart3, ExternalLink, FileText, Phone, Reply } from '@lucide/vue'
import type { MediaInfo, WabaComponent } from './types'
import { formatBytes, whatsappHtml } from './types'

/** A WhatsApp chat bubble: media, text, poll or WABA template components. */
defineProps<{
  text?: string | null
  media?: Pick<MediaInfo, 'kind' | 'url' | 'name' | 'size'> | null
  poll?: { question: string; options: string[]; multiple: boolean } | null
  header?: string | null
  headerFormat?: string | null
  footer?: string | null
  buttons?: WabaComponent['buttons']
}>()
const { t } = useTrans()
const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <div class="rounded-xl bg-[#efeae2] p-4 dark:bg-[#0b141a]">
    <div class="ml-auto w-fit max-w-[85%]">
      <div
        class="overflow-hidden rounded-lg rounded-tr-none bg-[#d9fdd3] text-[14px] leading-snug text-[#111b21] shadow-sm dark:bg-[#005c4b] dark:text-[#e9edef]"
      >
        <template v-if="media">
          <img
            v-if="media.kind === 'image'"
            :src="media.url"
            alt=""
            class="max-h-64 w-full object-cover"
          />
          <video
            v-else-if="media.kind === 'video'"
            :src="media.url"
            class="max-h-64 w-full"
            controls
            muted
          />
          <div
            v-else
            class="m-1 flex items-center gap-2 rounded-md bg-black/5 p-2 dark:bg-white/10"
          >
            <FileText class="h-8 w-8 shrink-0 text-red-500" />
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">{{ media.name ?? 'document.pdf' }}</p>
              <p class="text-xs opacity-60">PDF · {{ formatBytes(media.size ?? 0) }}</p>
            </div>
          </div>
        </template>
        <div
          v-else-if="headerFormat && headerFormat !== 'TEXT'"
          class="m-1 flex h-28 items-center justify-center rounded-md bg-black/5 text-xs uppercase opacity-60 dark:bg-white/10"
        >
          {{ headerFormat }}
        </div>

        <div class="px-2.5 pt-1.5 pb-1">
          <p v-if="header" class="mb-1 font-semibold">{{ header }}</p>
          <template v-if="poll">
            <p class="flex items-start gap-1.5 font-semibold">
              <BarChart3 class="mt-0.5 h-4 w-4 shrink-0" /> {{ poll.question || '…' }}
            </p>
            <p class="mb-2 text-xs opacity-60">
              {{ poll.multiple ? t('templates.poll.select_many') : t('templates.poll.select_one') }}
            </p>
            <div
              v-for="(option, i) in poll.options.filter(Boolean)"
              :key="i"
              class="mb-2 flex items-center gap-2"
            >
              <span class="h-4 w-4 shrink-0 rounded-full border-2 border-current opacity-50" />
              <span class="flex-1">{{ option }}</span>
            </div>
          </template>
          <!-- eslint-disable-next-line vue/no-v-html : whatsappHtml escapes the text first -->
          <p v-else-if="text" class="break-words whitespace-normal" v-html="whatsappHtml(text)" />
          <p v-else-if="!media" class="italic opacity-50">{{ t('templates.preview.empty') }}</p>
          <p v-if="footer" class="mt-1 text-xs opacity-60">{{ footer }}</p>
          <p class="mt-0.5 text-right text-[11px] opacity-60">{{ time }} ✓✓</p>
        </div>
      </div>
      <div v-if="buttons?.length" class="mt-1 flex flex-col gap-1">
        <div
          v-for="(button, i) in buttons"
          :key="i"
          class="flex items-center justify-center gap-1.5 rounded-lg bg-white py-2 text-sm font-medium text-[#027eb5] shadow-sm dark:bg-[#202c33] dark:text-[#53bdeb]"
        >
          <ExternalLink v-if="button.type === 'URL'" class="h-4 w-4" />
          <Phone v-else-if="button.type === 'PHONE_NUMBER'" class="h-4 w-4" />
          <Reply v-else class="h-4 w-4" />
          {{ button.text }}
        </div>
      </div>
    </div>
  </div>
</template>
