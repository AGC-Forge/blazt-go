import type { HttpContext } from '@adonisjs/core/http'
import vine from '@vinejs/vine'
import centrifugo from '#services/realtime/centrifugo_service'

const subscribeValidator = vine.create({
  channel: vine.string().trim().maxLength(200),
})

/** Issues Centrifugo tokens for the logged-in user. */
export default class RealtimeController {
  /** Connection token for the websocket. */
  async token({ auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    return response.ok({ token: centrifugo.connectionToken(user.id) })
  }

  /** Subscription token for one channel the user is allowed to read. */
  async subscribe({ auth, request, response }: HttpContext) {
    const user = auth.getUserOrFail()
    if (!user.role) await user.load('role')
    const { channel } = await request.validateUsing(subscribeValidator)

    if (!centrifugo.canSubscribe(channel, { id: user.id, isAdmin: user.isAdmin })) {
      return response.forbidden({ message: 'Not allowed to subscribe to this channel.' })
    }
    return response.ok({ token: centrifugo.subscriptionToken(user.id, channel) })
  }
}
