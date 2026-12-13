import type { Data } from '@generated/data'

export type Device = Data.Device
export type DeviceStatus = 'connected' | 'connecting' | 'disconnected' | 'failed'
export type ConnectMethod = 'qr' | 'pairing_code'
