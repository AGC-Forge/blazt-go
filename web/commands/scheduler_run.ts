import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

const TICK_MS = 1000
const DEVICE_HEARTBEAT_MS = 60_000
const CLEANUP_MS = 60 * 60_000
const SEARCH_SYNC_MS = 5000

/**
 * Turns due entries of the Redis campaign schedule into `campaign.tick` jobs.
 * Safe to run more than one instance: popping due entries is atomic.
 */
export default class SchedulerRun extends BaseCommand {
  static commandName = 'scheduler:run'
  static description = 'Publish campaign.tick jobs for campaigns whose next send is due'
  static options: CommandOptions = { startApp: true, staysAlive: true }

  async run() {
    const { default: rabbitmq } = await import('#services/queue/rabbitmq')
    const { default: CampaignSchedule } = await import('#services/sender/campaign_schedule')
    const { QUEUES } = await import('#services/queue/queues')
    const { default: DeviceService } = await import('#services/devices/device_service')
    const { default: ValidationService } = await import('#services/validator/validation_service')
    const { default: MediaService } = await import('#services/templates/media_service')
    const { default: CampaignService } = await import('#services/sender/campaign_service')
    const { default: typesense } = await import('#services/search/typesense')
    const { default: redis } = await import('@adonisjs/redis/services/main')
    const { SEARCH_QUEUED_KEY } = await import('#jobs/search_index')

    await rabbitmq.ready()
    let stopped = false
    let timer: NodeJS.Timeout | undefined
    let lastHeartbeat = 0
    let lastCleanup = 0
    let lastSearchSync = 0

    const loop = async () => {
      if (stopped) return
      try {
        const due = await CampaignSchedule.popDue()
        for (const campaignId of due) {
          try {
            await rabbitmq.publish(QUEUES.campaignTick, { campaignId })
          } catch (error) {
            // Put it back so the campaign is not stranded; retried next tick.
            await CampaignSchedule.schedule(campaignId, Date.now() + TICK_MS)
            throw error
          }
        }
      } catch (error) {
        this.logger.error(`scheduler tick failed: ${(error as Error).message}`)
      }
      // Heartbeat for the admin System page.
      redis.set('scheduler:heartbeat', String(Date.now()), 'EX', 60).catch(() => {})
      // Ask a worker to push changed messages to Typesense; at most one job waits at a time.
      if (typesense.enabled && Date.now() - lastSearchSync > SEARCH_SYNC_MS) {
        lastSearchSync = Date.now()
        redis
          .set(SEARCH_QUEUED_KEY, '1', 'PX', 60_000, 'NX')
          .then((queued) => (queued ? rabbitmq.publish(QUEUES.searchIndex, {}) : null))
          .catch(() => {})
      }
      // Re-sync WAHA device status in case a session.status webhook was missed.
      if (Date.now() - lastHeartbeat > DEVICE_HEARTBEAT_MS) {
        lastHeartbeat = Date.now()
        DeviceService.syncAllWaha().catch(() => {})
        CampaignService.maintain().catch((error) =>
          this.logger.error(`campaign maintenance failed: ${(error as Error).message}`)
        )
      }
      // Hourly: drop old validation results, sweep unused/undeleted media.
      if (Date.now() - lastCleanup > CLEANUP_MS) {
        lastCleanup = Date.now()
        ValidationService.cleanup().catch(() => {})
        MediaService.sweep().catch(() => {})
      }
      timer = setTimeout(loop, TICK_MS)
    }

    this.app.terminating(async () => {
      stopped = true
      clearTimeout(timer)
      await rabbitmq.close()
    })

    this.logger.info('Scheduler running. Press Ctrl+C to stop.')
    await loop()
  }
}
