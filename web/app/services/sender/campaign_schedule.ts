import redis from '@adonisjs/redis/services/main'

/**
 * When each running campaign sends its next message. A Redis sorted set keyed
 * by campaign id, scored by the unix time (ms) of the next send. Pausing or
 * stopping a campaign removes its entry; resuming adds it back.
 */
const KEY = 'campaign:schedule'

// Pop up to ARGV[2] members whose score <= ARGV[1], atomically, so two
// scheduler instances never publish the same tick twice.
const POP_DUE = `
local due = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[1], 'LIMIT', 0, ARGV[2])
if #due > 0 then redis.call('ZREM', KEYS[1], unpack(due)) end
return due
`

export default class CampaignSchedule {
  static async schedule(campaignId: string, at: number = Date.now()) {
    await redis.zadd(KEY, at, campaignId)
  }

  static async unschedule(campaignId: string) {
    await redis.zrem(KEY, campaignId)
  }

  static async popDue(now: number = Date.now(), limit = 100): Promise<string[]> {
    return (await redis.eval(POP_DUE, 1, KEY, now, limit)) as string[]
  }
}
