import { CampaignSchema } from '#database/schema'
import { column, manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Channel from '#models/channel'
import ContactGroup from '#models/contact_group'
import type { SenderSettings } from '#services/sender/sender_settings'

export type CampaignStatus = 'running' | 'paused' | 'stopped' | 'completed' | 'failed'

export default class Campaign extends CampaignSchema {
  @column({ prepare: (value: SenderSettings) => JSON.stringify(value ?? {}) })
  declare settings: SenderSettings

  @manyToMany(() => Channel, {
    pivotTable: 'campaign_channels',
    pivotForeignKey: 'campaign_id',
    pivotRelatedForeignKey: 'channel_id',
    pivotColumns: ['sent_count', 'last_used_at'],
  })
  declare channels: ManyToMany<typeof Channel>

  @manyToMany(() => ContactGroup, {
    pivotTable: 'campaign_contact_groups',
    pivotForeignKey: 'campaign_id',
    pivotRelatedForeignKey: 'group_id',
  })
  declare contactGroups: ManyToMany<typeof ContactGroup>

  get isFinished() {
    return ['stopped', 'completed', 'failed'].includes(this.status)
  }
}
