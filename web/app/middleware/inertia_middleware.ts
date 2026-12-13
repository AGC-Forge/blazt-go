import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import env from '#start/env'
import UserTransformer from '#transformers/user_transformer'
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'
import i18nManager from '@adonisjs/i18n/services/main'

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  share(ctx: HttpContext) {
    /**
     * The share method is called everytime an Inertia page is rendered. In
     * certain cases, a page may get rendered before the session middleware
     * or the auth middleware are executed. For example: During a 404 request.
     *
     * In that case, we must always assume that HttpContext is not fully hydrated
     * with all the properties
     */
    const { session, auth, request } = ctx as Partial<HttpContext>

    /**
     * Fetching the first error from the flash messages
     */
    const error = session?.flashMessages.get('error') as string
    const success = session?.flashMessages.get('success') as string
    const locale = ctx.i18n?.locale ?? i18nManager.defaultLocale

    /**
     * Flat translation map read by the `useTrans()` composable on the client.
     * Keys come namespaced by file name, e.g. "messages.auth.button_login".
     * Missing keys in the current locale fall back to the default locale.
     */
    const translations: Record<string, string> = ctx.i18n
      ? { ...ctx.i18n.fallbackTranslations, ...ctx.i18n.localeTranslations }
      : i18nManager.getTranslationsFor(locale)

    const theme: 'light' | 'dark' =
      request?.plainCookie('app_theme', {
        defaultValue: 'light',
        encoded: false,
      }) ?? 'light'

    /**
     * Data shared with all Inertia pages. Make sure you are using
     * transformers for rich data-types like Models.
     */
    return {
      errors: ctx.inertia.always(this.getValidationErrors(ctx)),
      flash: ctx.inertia.always({
        error,
        success,
      }),
      user: ctx.inertia.always(auth?.user ? UserTransformer.transform(auth.user) : undefined),
      centrifugoUrl: ctx.inertia.always(
        env.get('CENTRIFUGO_WS_URL', 'ws://localhost:8000/connection/websocket')
      ),
      locale: ctx.inertia.always(locale),
      translations: ctx.inertia.always(translations),
      preferences: ctx.inertia.always({ theme }),
    }
  }

  flash(ctx: HttpContext) {
    /**
     * Flash messages travel in the dedicated `flash` field of the page
     * object instead of props, and the client strips them from history
     * state so they never reappear when navigating back.
     */
    const { session } = ctx as Partial<HttpContext>

    const success: string | undefined = session?.flashMessages.get('success')
    const error: string | undefined = session?.flashMessages.get('error')

    return { success, error }
  }

  async handle(ctx: HttpContext, next: NextFn) {
    await this.init(ctx)

    const output = await next()
    this.dispose(ctx)

    return output
  }
}

declare module '@adonisjs/inertia/types' {
  type MiddlewareSharedProps = InferSharedProps<InertiaMiddleware>
  export interface SharedProps extends MiddlewareSharedProps {}
}
