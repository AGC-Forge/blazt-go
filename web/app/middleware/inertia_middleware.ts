import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import env from '#start/env'
import UserTransformer from '#transformers/user_transformer'
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'
import i18nManager from '@adonisjs/i18n/services/main'

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  share(ctx: HttpContext) {
    const { session, auth, request } = ctx as Partial<HttpContext>

    const error = session?.flashMessages.get('error') as string
    const success = session?.flashMessages.get('success') as string
    const locale = ctx.i18n?.locale ?? i18nManager.defaultLocale

    const translations: Record<string, string> = ctx.i18n
      ? { ...ctx.i18n.fallbackTranslations, ...ctx.i18n.localeTranslations }
      : i18nManager.getTranslationsFor(locale)

    const theme: 'light' | 'dark' =
      request?.plainCookie('app_theme', {
        defaultValue: 'light',
        encoded: false,
      }) ?? 'light'

    const user = auth?.user
    const impersonator = session?.get('impersonator_label') as
      { email: string; name: string | null } | undefined

    return {
      errors: ctx.inertia.always(this.getValidationErrors(ctx)),
      flash: ctx.inertia.always({ error, success }),
      user: ctx.inertia.always(user ? UserTransformer.transform(user) : undefined),
      isAdmin: ctx.inertia.always(user?.isAdmin ?? false),
      impersonator: ctx.inertia.always(user && impersonator ? impersonator : null),
      centrifugoUrl: ctx.inertia.always(env.get('CENTRIFUGO_WS_URL')),
      locale: ctx.inertia.always(locale),
      translations: ctx.inertia.always(translations),
      preferences: ctx.inertia.always({ theme }),
    }
  }

  flash(ctx: HttpContext) {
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
