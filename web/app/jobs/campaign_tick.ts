import CampaignService, { type CampaignTickJob } from '#services/sender/campaign_service'

/** Sends at most one message of a running campaign, then schedules the next. */
export default async function campaignTick(job: CampaignTickJob) {
  await CampaignService.tick(job)
}
