import type { ChannelStatus } from '#services/messaging/constants'
import type { WahaSessionStatus } from '#services/waha/waha_client'

/** WAHA session status -> device status. */
export const WAHA_STATUS_MAP: Record<WahaSessionStatus, ChannelStatus> = {
  STARTING: 'connecting',
  SCAN_QR_CODE: 'connecting',
  WORKING: 'connected',
  STOPPED: 'disconnected',
  FAILED: 'failed',
}

/** "6281234@c.us" / "6281234:12@s.whatsapp.net" -> "6281234". */
export function phoneFromWahaId(id: string | undefined | null): string | null {
  if (!id) return null
  const digits = id.split('@')[0].split(':')[0].replace(/\D/g, '')
  return digits || null
}

/** "+62 812-3456" -> "628123456". */
export function digitsOnly(value: string | null | undefined): string | null {
  const digits = (value ?? '').replace(/\D/g, '')
  return digits || null
}
