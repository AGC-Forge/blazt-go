export type WaStatus = 'not_checked' | 'active' | 'inactive'

export type ContactRow = {
  id: string
  name: string | null
  phone: string
  country: string | null
  waStatus: WaStatus | string
  optedOut: boolean
  checkedAt: string | null
  createdAt: string | null
  groupIds: string[]
}

export type ContactGroup = { id: string; name: string; description: string | null; count: number }

export type ContactStats = {
  total: number
  notChecked: number
  active: number
  inactive: number
  optedOut: number
}

export type ContactImport = {
  id: string
  source: 'txt' | 'csv' | 'bulk' | string
  fileName: string | null
  groupId: string | null
  status: 'pending' | 'running' | 'completed' | 'failed' | string
  totalRows: number
  processedRows: number
  createdCount: number
  existingCount: number
  duplicateCount: number
  invalidCount: number
  invalidSamples: { line: number; value: string }[]
  error: string | null
  createdAt: string | null
  finishedAt: string | null
}

export type ContactFilters = {
  q?: string
  group?: string
  status?: WaStatus
  country?: string
  optedOut?: 'yes' | 'no'
  page: number
  perPage: number
  sort?: 'newest' | 'oldest' | 'name' | 'phone'
}
