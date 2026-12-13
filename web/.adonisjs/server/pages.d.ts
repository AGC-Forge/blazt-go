import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'app/index': ExtractProps<(typeof import('../../inertia/pages/app/index.vue'))['default']>
    'auth/forgot-password': ExtractProps<(typeof import('../../inertia/pages/auth/forgot-password.vue'))['default']>
    'auth/login': ExtractProps<(typeof import('../../inertia/pages/auth/login.vue'))['default']>
    'auth/reset-password': ExtractProps<(typeof import('../../inertia/pages/auth/reset-password.vue'))['default']>
    'auth/signup': ExtractProps<(typeof import('../../inertia/pages/auth/signup.vue'))['default']>
    'auth/verify-email': ExtractProps<(typeof import('../../inertia/pages/auth/verify-email.vue'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'home': ExtractProps<(typeof import('../../inertia/pages/home.vue'))['default']>
    'app/devices': ExtractProps<(typeof import('../../inertia/pages/app/devices.vue'))['default']>
    'app/sender': ExtractProps<(typeof import('../../inertia/pages/app/sender.vue'))['default']>
    'app/tools': ExtractProps<(typeof import('../../inertia/pages/app/tools.vue'))['default']>
    'app/settings': ExtractProps<(typeof import('../../inertia/pages/app/settings.vue'))['default']>
    'app/profile': ExtractProps<(typeof import('../../inertia/pages/app/profile.vue'))['default']>
  }
}
