import { computed } from 'vue'
import { usePage } from '@inertiajs/vue3'

export function useAuth() {
  const page = usePage<SharedProps>()

  const user = computed<User | undefined>(() => page.props.user)

  const isAuthenticated = computed(() => !!page.props.user)

  const isAdmin = computed(() => page.props.isAdmin ?? false)

  const role = computed<Role | null>(() => page.props.user?.role ?? null)

  const roleName = computed(() => role.value?.name ?? null)

  /** Cek apakah user memiliki role tertentu */
  const hasRole = (name: string) => role.value?.name === name

  /** Cek apakah level role >= threshold */
  const atLeast = (level: number) => (role.value?.level ?? 0) >= level

  return {
    user,
    isAuthenticated,
    isAdmin,
    role,
    roleName,
    hasRole,
    atLeast,
  }
}
