export type TemplateType = 'text' | 'media' | 'poll' | 'waba'

export type MediaInfo = {
  id: string
  kind: 'image' | 'video' | 'document' | string
  mime: string
  size: number
  name: string | null
  url: string
}

export type WabaComponent = {
  type: string
  format?: string
  text?: string
  buttons?: { type: string; text: string; url?: string; phone_number?: string }[]
}

export type WabaTemplate = {
  id: string
  channelId: string
  name: string
  language: string
  category: string | null
  status: string
  components: WabaComponent[]
  syncedAt: string | null
}

export type MessageTemplate = {
  id: string
  groupId: string
  name: string
  type: TemplateType | string
  body: string | null
  media: MediaInfo | null
  poll: { question: string; options: string[]; multiple: boolean } | null
  wabaTemplateId: string | null
  wabaParams: { header: string[]; body: string[] } | null
  updatedAt: string | null
}

export type TemplateGroup = { id: string; name: string; description: string | null; count: number }

export type MediaRule = { mime: string; kind: string; maxBytes: number }

export function placeholderCount(text: string | undefined) {
  const found = [...(text ?? '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1]))
  return found.length ? Math.max(...found) : 0
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** WhatsApp-style formatting (*bold*, _italic_, ~strike~, ```mono```) on escaped text. */
export function whatsappHtml(text: string) {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
  return escaped
    .replace(/```([\s\S]+?)```/g, '<code>$1</code>')
    .replace(/(^|[\s(])\*(\S(?:[^*\n]*\S)?)\*(?=[\s).,!?:;]|$)/g, '$1<strong>$2</strong>')
    .replace(/(^|[\s(])_(\S(?:[^_\n]*\S)?)_(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>')
    .replace(/(^|[\s(])~(\S(?:[^~\n]*\S)?)~(?=[\s).,!?:;]|$)/g, '$1<s>$2</s>')
    .replace(/\n/g, '<br>')
}
