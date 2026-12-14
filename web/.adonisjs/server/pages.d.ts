import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'app/admin/audit/index': ExtractProps<(typeof import('../../inertia/pages/app/admin/audit/index.vue'))['default']>
    'app/admin/index': ExtractProps<(typeof import('../../inertia/pages/app/admin/index.vue'))['default']>
    'app/admin/settings/index': ExtractProps<(typeof import('../../inertia/pages/app/admin/settings/index.vue'))['default']>
    'app/admin/system/index': ExtractProps<(typeof import('../../inertia/pages/app/admin/system/index.vue'))['default']>
    'app/admin/users/index': ExtractProps<(typeof import('../../inertia/pages/app/admin/users/index.vue'))['default']>
    'app/devices/index': ExtractProps<(typeof import('../../inertia/pages/app/devices/index.vue'))['default']>
    'app/history/index': ExtractProps<(typeof import('../../inertia/pages/app/history/index.vue'))['default']>
    'app/index': ExtractProps<(typeof import('../../inertia/pages/app/index.vue'))['default']>
    'app/profile/index': ExtractProps<(typeof import('../../inertia/pages/app/profile/index.vue'))['default']>
    'app/sender/index': ExtractProps<(typeof import('../../inertia/pages/app/sender/index.vue'))['default']>
    'app/settings/index': ExtractProps<(typeof import('../../inertia/pages/app/settings/index.vue'))['default']>
    'app/tools/contacts/index': ExtractProps<(typeof import('../../inertia/pages/app/tools/contacts/index.vue'))['default']>
    'app/tools/index': ExtractProps<(typeof import('../../inertia/pages/app/tools/index.vue'))['default']>
    'app/tools/number-generator/index': ExtractProps<(typeof import('../../inertia/pages/app/tools/number-generator/index.vue'))['default']>
    'app/tools/templates/index': ExtractProps<(typeof import('../../inertia/pages/app/tools/templates/index.vue'))['default']>
    'app/tools/validator/index': ExtractProps<(typeof import('../../inertia/pages/app/tools/validator/index.vue'))['default']>
    'auth/forgot-password': ExtractProps<(typeof import('../../inertia/pages/auth/forgot-password.vue'))['default']>
    'auth/login': ExtractProps<(typeof import('../../inertia/pages/auth/login.vue'))['default']>
    'auth/reset-password': ExtractProps<(typeof import('../../inertia/pages/auth/reset-password.vue'))['default']>
    'auth/signup': ExtractProps<(typeof import('../../inertia/pages/auth/signup.vue'))['default']>
    'auth/verify-email': ExtractProps<(typeof import('../../inertia/pages/auth/verify-email.vue'))['default']>
    'errors/maintenance': ExtractProps<(typeof import('../../inertia/pages/errors/maintenance.vue'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'home': ExtractProps<(typeof import('../../inertia/pages/home.vue'))['default']>
  }
}
