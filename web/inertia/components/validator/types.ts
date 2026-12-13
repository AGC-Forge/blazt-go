export type RunStatus = 'pending' | 'running' | 'paused' | 'completed' | 'cancelled' | 'failed'

export type ValidationRun = {
  id: string
  mode: 'database' | 'manual' | string
  status: RunStatus | string
  channelId: string | null
  scope: { groupId?: string | null; statuses?: string[] }
  delayMs: number
  total: number
  processed: number
  activeCount: number
  inactiveCount: number
  errorCount: number
  invalidCount: number
  error: string | null
  createdAt: string | null
  startedAt: string | null
  finishedAt: string | null
}

export type ValidatorDevice = {
  id: string
  name: string
  status: string
  phoneNumber: string | null
}

export type ResultRow = {
  phone: string
  status: string
  checkedAt: string | null
  name: string | null
}
