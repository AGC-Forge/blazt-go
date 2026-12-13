import { CampaignRecipientSchema } from '#database/schema'

export type RecipientStatus =
  'pending' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped'

export default class CampaignRecipient extends CampaignRecipientSchema {}
