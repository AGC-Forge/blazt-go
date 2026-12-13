declare global {
  interface Role {
    id: string
    name: 'admin' | 'user' | string
    level: number | null
    description: string | null
  }

  interface User {
    id: string
    fullName: string | null
    email: string
    initials: string
    isActive: boolean | null
    roleId: string | null
    status: string
    lastLoginAt: string | null
    emailVerifiedAt: string | null
    createdAt: string
    updatedAt: string | null
    role: Role | null
  }

  interface SharedProps {
    user?: User
    isAdmin: boolean
    flash: { success?: string; error?: string }
    errors: Record<string, string>
    locale: string
    translations: Record<string, string>
    preferences: { theme: 'light' | 'dark' }
    [key: string]: unknown
  }
}

export {}
