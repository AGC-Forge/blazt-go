export type CampaignStatus = 'running' | 'paused' | 'stopped' | 'completed' | 'failed'

export type Campaign = {
  id: string
  name: string
  status: CampaignStatus | string
  templateGroupId: string | null
  total: number
  sentCount: number
  failedCount: number
  skippedCount: number
  deliveredCount: number
  readCount: number
  pauseReason: string | null
  intervalMin: number | null
  intervalMax: number | null
  nextSendAt: string | null
  startedAt: string | null
  finishedAt: string | null
  createdAt: string | null
  devices?: { id: string; name: string; status: string; sent: number }[]
}

export type SenderDevice = {
  id: string
  name: string
  type: string
  status: string
  phoneNumber: string | null
}

export type Option = { id: string; name: string; count: number }
export type TemplateGroupOption = Option & { types: string[] }

export type Recipient = {
  id: number
  phone: string
  name: string | null
  status: string
  attempt: number
  error: string | null
  message: string | null
  sentAt: string | null
  deliveredAt: string | null
  readAt: string | null
  device: string | null
  template: string | null
}

export const STATUS_CLASS: Record<string, string> = {
  running: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
  paused: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  stopped: 'bg-muted text-muted-foreground',
  completed: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  failed: 'bg-red-500/15 text-red-700 dark:text-red-400',
  pending: 'bg-muted text-muted-foreground',
  sending: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
  sent: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
  delivered: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  read: 'bg-emerald-600/20 text-emerald-800 dark:text-emerald-300',
  skipped: 'bg-muted text-muted-foreground',
}
