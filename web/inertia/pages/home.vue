<script setup lang="ts">
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  ListChecks,
  MessageSquareText,
  ShieldCheck,
  Smartphone,
} from '@lucide/vue'
import { Link } from '@adonisjs/inertia/vue'
import type { Data } from '@generated/data'
import MetaHead from '@/components/MetaHead.vue'

defineProps<{ registrationOpen: boolean }>()
const page = usePage<Data.SharedProps>()
const { t } = useTrans()
const signedIn = computed(() => !!page.props.user)

const features = [
  { key: 'devices', icon: Smartphone },
  { key: 'contacts', icon: ListChecks },
  { key: 'templates', icon: MessageSquareText },
  { key: 'sender', icon: CalendarClock },
  { key: 'safety', icon: ShieldCheck },
  { key: 'reports', icon: BarChart3 },
]
const steps = ['connect', 'import', 'send']
const year = new Date().getFullYear()
</script>

<template>
  <MetaHead :description="t('home.meta_description')" />
  <div class="flex min-h-screen flex-col bg-background">
    <header class="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-md">
      <div class="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
        <Link href="/" class="text-xl font-bold font-serif">
          Blazt <span class="text-[#25D366]">Go</span>
        </Link>
        <div class="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          <ThemeToggle />
          <Button v-if="signedIn" as-child size="sm">
            <Link href="/app">{{ t('home.open_app') }}</Link>
          </Button>
          <template v-else>
            <Button as-child size="sm" variant="ghost">
              <Link href="/login">{{ t('home.login') }}</Link>
            </Button>
            <Button v-if="registrationOpen" as-child size="sm" class="hidden sm:inline-flex">
              <Link href="/signup">{{ t('home.signup') }}</Link>
            </Button>
          </template>
        </div>
      </div>
    </header>

    <main class="flex-1">
      <section class="container mx-auto px-4 py-16 text-center md:px-6 md:py-24">
        <span
          class="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs text-muted-foreground"
        >
          <span class="h-2 w-2 rounded-full bg-[#25D366]" /> {{ t('home.badge') }}
        </span>
        <h1 class="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          {{ t('home.title') }}
        </h1>
        <p class="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">{{ t('home.subtitle') }}</p>
        <div class="mt-8 flex flex-wrap justify-center gap-3">
          <Button as-child size="lg">
            <Link :href="signedIn ? '/app' : '/login'">
              {{ signedIn ? t('home.open_app') : t('home.cta') }} <ArrowRight class="h-4 w-4" />
            </Link>
          </Button>
          <Button v-if="!signedIn && registrationOpen" as-child size="lg" variant="outline">
            <Link href="/signup">{{ t('home.signup') }}</Link>
          </Button>
        </div>
      </section>

      <section class="border-y bg-muted/30">
        <div class="container mx-auto px-4 py-16 md:px-6">
          <h2 class="text-center text-2xl font-bold sm:text-3xl">{{ t('home.features_title') }}</h2>
          <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card v-for="f in features" :key="f.key">
              <CardHeader>
                <div
                  class="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366]/10 text-[#25D366]"
                >
                  <component :is="f.icon" class="h-5 w-5" />
                </div>
                <CardTitle class="text-base">{{ t(`home.feature.${f.key}.title`) }}</CardTitle>
                <CardDescription>{{ t(`home.feature.${f.key}.desc`) }}</CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      <section class="container mx-auto px-4 py-16 md:px-6">
        <h2 class="text-center text-2xl font-bold sm:text-3xl">{{ t('home.steps_title') }}</h2>
        <ol class="mx-auto mt-10 grid max-w-4xl gap-6 sm:grid-cols-3">
          <li v-for="(s, i) in steps" :key="s" class="text-center">
            <div
              class="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold"
            >
              {{ i + 1 }}
            </div>
            <h3 class="mt-3 font-semibold">{{ t(`home.step.${s}.title`) }}</h3>
            <p class="mt-1 text-sm text-muted-foreground">{{ t(`home.step.${s}.desc`) }}</p>
          </li>
        </ol>
      </section>
    </main>

    <footer class="border-t">
      <div
        class="container mx-auto flex flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row md:px-6"
      >
        <span>© {{ year }} Blazt Go</span>
        <span>{{ t('home.footer') }}</span>
      </div>
    </footer>
  </div>
</template>
