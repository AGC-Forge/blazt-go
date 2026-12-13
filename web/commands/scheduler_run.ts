import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

const TICK_MS = 1000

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

    await rabbitmq.ready()
    let stopped = false
    let timer: NodeJS.Timeout | undefined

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
