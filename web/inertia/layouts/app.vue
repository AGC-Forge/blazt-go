<script setup lang="ts">
import type { Data } from '@generated/data'
import { House, LogOut, Smartphone, User, Send, Settings, Settings2, Shield } from '@lucide/vue'
import { router, usePage } from '@inertiajs/vue3'
import { urlFor } from '~/client'
import { Link } from '@adonisjs/inertia/vue'
import FlashToasts from '~/components/flash_toasts.vue'
import GlobalAlertDialog from '~/components/GlobalAlertDialog.vue'
import ImpersonationBanner from '~/components/ImpersonationBanner.vue'
import ThemeToggle from '~/components/ThemeToggle.vue'

const page = usePage<Data.SharedProps>()
const auth = useAuthStore()

const { user, isAdmin, roleName, hasRole } = useAuth()

watch(user, (value) => auth.setUser(value), { immediate: true })

const navItems = [
  { label: 'Dashboard', value: 'dashboard', href: '/app', icon: House },
  { label: 'Devices', value: 'devices', href: '/app/devices', icon: Smartphone },
  { label: 'Sender', value: 'sender', href: '/app/sender', icon: Send },
  { label: 'Tools', value: 'tools', href: '/app/tools', icon: Settings2 },
  { label: 'Settings', value: 'settings', href: '/app/settings', icon: Settings },
]

// Otomatis mendeteksi tab aktif berdasarkan URL Inertia saat ini
const activeTab = computed(() => {
  const currentPath = page.url.split('?')[0] || '/app'
  // Pilih href terpanjang yang cocok: "/app" juga prefix dari "/app/devices",
  // jadi tanpa ini Dashboard selalu menang.
  const matched = navItems
    .filter((item) => currentPath === item.href || currentPath.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]
  return matched ? matched.value : 'dashboard'
})

// Konsisten dengan navItems (Dashboard mengarah ke /app)
const leftItems = navItems.slice(0, 2)
const rightItems = navItems.slice(3, 5)
</script>

<template>
  <div class="min-h-screen flex flex-col bg-background">
    <header
      class="fixed top-0 inset-x-0 z-50 bg-background/90 backdrop-blur-md border-b border-border"
    >
      <div class="container mx-auto">
        <div class="flex items-center justify-between h-16 px-4 md:px-6">
          <Link href="/app" class="flex items-center">
            <h2 class="text-xl font-bold font-serif">
              Blazt <span class="font-bold text-[#25D366]">Go</span>
            </h2>
          </Link>

          <div class="flex items-center gap-4">
            <LanguageSwitcher />
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <div
                  class="flex items-center w-auto rounded-full cursor-pointer hover:bg-accent px-2 py-1 border border-border"
                >
                  <Avatar class="h-7 w-7">
                    <AvatarImage src="/images/no-avatar.jpg" :alt="user?.fullName" />
                    <AvatarFallback>{{ user?.fullName?.charAt(0) ?? 'U' }}</AvatarFallback>
                  </Avatar>
                  <h2 class="ml-2 text-sm font-medium hidden sm:block">{{ user?.fullName }}</h2>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent class="w-56" align="end">
                <DropdownMenuLabel>{{ user?.fullName }}</DropdownMenuLabel>
                <DropdownMenuItem as-child class="cursor-pointer">
                  <Link href="/app/profile">
                    <User class="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  v-if="user?.role?.name === 'admin'"
                  as-child
                  class="cursor-pointer"
                >
                  <Link href="/app/admin">
                    <Shield class="mr-2 h-4 w-4" />
                    Admin
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  class="cursor-pointer"
                  @click="router.post(urlFor('session.destroy'))"
                >
                  <LogOut class="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div class="hidden md:flex items-center justify-center pb-3">
          <Tabs :model-value="activeTab">
            <TabsList class="bg-muted/70 px-2 rounded-lg shadow-sm py-1">
              <TabsTrigger
                v-for="item in navItems"
                :key="item.value"
                :value="item.value"
                class="gap-2 px-3 cursor-pointer transition-all data-active:bg-[#25D366] data-active:text-white data-active:font-semibold data-active:shadow-sm data-active:hover:text-white dark:data-active:border-transparent dark:data-active:bg-green-700 dark:data-active:text-white dark:data-active:hover:text-white"
                @click="router.visit(item.href)"
              >
                <component :is="item.icon" class="h-4 w-4" />
                {{ item.label }}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>
    </header>

    <main class="container mx-auto flex-1 px-4 pt-20 pb-24 md:pt-32 md:pb-10 overflow-y-auto">
      <div class="w-full max-w-4xl mx-auto flex flex-col gap-4">
        <slot />
      </div>
    </main>

    <FlashToasts />
    <GlobalAlertDialog />
    <ImpersonationBanner />

    <nav
      aria-label="Bottom Navigation"
      class="fixed inset-x-0 bottom-0 z-50 border-t border-border pb-[env(safe-area-inset-bottom)] bg-background/90 backdrop-blur-md md:hidden"
    >
      <div class="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
        <Link
          v-for="item in leftItems"
          :key="item.value"
          :href="item.href"
          class="relative flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors"
          :class="
            activeTab === item.value
              ? 'font-semibold text-green-700 dark:text-[#25D366]'
              : 'text-muted-foreground hover:text-foreground'
          "
        >
          <span
            v-if="activeTab === item.value"
            class="absolute top-0 h-0.75 w-10 rounded-b-full bg-green-600 dark:bg-[#25D366]"
          />
          <component :is="item.icon" class="h-5 w-5" />
          <span>{{ item.label }}</span>
        </Link>

        <Link
          href="/app/sender"
          class="relative flex h-full flex-col items-center justify-end pb-2 text-xs"
        >
          <div
            class="absolute -top-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-b from-[#25D366] to-[#128C7E] text-zinc-950 shadow-[0_5px_0_0_#075E54,0_10px_20px_rgba(37,211,102,0.35)] transition-transform active:translate-y-0.5"
          >
            <Send class="h-6 w-6 stroke-[2.2]" />
          </div>
          <span
            class="font-semibold"
            :class="
              activeTab === 'sender' ? 'text-green-700 dark:text-[#25D366]' : 'text-foreground'
            "
          >
            Sender
          </span>
        </Link>

        <Link
          v-for="item in rightItems"
          :key="item.value"
          :href="item.href"
          class="relative flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors"
          :class="
            activeTab === item.value
              ? 'font-semibold text-green-700 dark:text-[#25D366]'
              : 'text-muted-foreground hover:text-foreground'
          "
        >
          <span
            v-if="activeTab === item.value"
            class="absolute top-0 h-0.75 w-10 rounded-b-full bg-green-600 dark:bg-[#25D366]"
          />
          <component :is="item.icon" class="h-5 w-5" />
          <span>{{ item.label }}</span>
        </Link>
      </div>
    </nav>
  </div>
</template>
