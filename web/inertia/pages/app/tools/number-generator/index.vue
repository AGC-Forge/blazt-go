<script setup lang="ts">
import { reactive, ref } from 'vue'
import { api, ApiError } from '~/composables/useApi'
import { ArrowLeft, Copy, ClipboardCheck } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Link } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'
import { countryOptions } from '@/components/contacts/countries'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '~/components/ui/spinner'
import CountrySelect from '~/components/CountrySelect.vue'
import CountryFlag from '~/components/CountryFlag.vue'

interface ProviderOption {
  key: string
  label: string
}

const props = defineProps<{
  countries: string[]
  providersByCountry: Record<string, ProviderOption[]>
}>()

const { t, currentLocale } = useTrans()

const form = reactive({
  country: 'ID',
  count: 10,
  provider: '' as string,
})

const generatedNumbers = ref<string[]>([])
const activeCountry = ref<string>('ID')
const activeProvider = ref<string | null>(null)
const isLoading = ref(false)
const errors = ref<Record<string, string>>({})
const copied = ref<string | null>(null) // nomor yang baru dicopy (untuk feedback tombol)

const availableProviders = computed<ProviderOption[]>(() => {
  return props.providersByCountry?.[form.country] ?? []
})

const hasProviders = computed(() => availableProviders.value.length > 0)

const options = computed(() => countryOptions(props.countries, currentLocale.value))

watch(
  () => form.country,
  () => {
    form.provider = ''
  }
)

const submit = async () => {
  isLoading.value = true
  generatedNumbers.value = []
  errors.value = {}

  try {
    const body: Record<string, unknown> = {
      country: form.country,
      count: form.count,
    }
    if (form.provider) body.provider = form.provider

    const data = await api.post<{
      numbers: string[]
      country: string
      provider?: string
    }>('/app/tools/number-generator', body)

    generatedNumbers.value = data.numbers
    activeCountry.value = data.country
    activeProvider.value = data.provider ?? null
    toast.success(`Generated ${data.numbers.length} numbers`)
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 422) {
        Object.assign(errors.value, error.fields)
      } else {
        toast.error(error.message || 'Failed to generate numbers')
      }
    } else {
      console.error(error)
      toast.error('Unexpected error')
    }
  } finally {
    isLoading.value = false
  }
}

const copyOne = async (num: string) => {
  await navigator.clipboard.writeText(num)
  copied.value = num
  toast.success('Copied', { description: num })
  setTimeout(() => {
    if (copied.value === num) copied.value = null
  }, 1500)
}

const copyAll = async () => {
  if (!generatedNumbers.value.length) return
  await navigator.clipboard.writeText(generatedNumbers.value.join('\n'))
  toast.success(`Copied ${generatedNumbers.value.length} numbers`)
}
</script>

<template>
  <MetaHead
    :title="t('tools.numbergenerator.title')"
    :description="t('tools.numbergenerator.description')"
  />
  <App>
    <div class="flex flex-col gap-6">
      <div>
        <Link
          href="/app/tools"
          class="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft class="h-4 w-4" /> {{ t('tools.title') }}
        </Link>
        <h2 class="text-2xl font-bold sm:text-3xl">
          {{ t('tools.numbergenerator.title') }}
        </h2>
        <p class="text-muted-foreground">
          {{ t('tools.numbergenerator.description') }}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{{ t('tools.numbergenerator.card.title') }}</CardTitle>
          <CardDescription>{{ t('tools.numbergenerator.card.description') }}</CardDescription>
        </CardHeader>
        <CardContent>
          <form class="space-y-4" @submit.prevent="submit">
            <FieldGroup>
              <Field>
                <FieldLabel for="country">{{ t('contacts.field.country') }}</FieldLabel>
                <CountrySelect id="country" v-model="form.country" :options="options" />
                <FieldDescription>
                  {{ t('tools.numbergenerator.field.country.description') }}
                </FieldDescription>
                <p v-if="errors.country" class="text-sm text-destructive">
                  {{ errors.country }}
                </p>
              </Field>

              <Field v-if="hasProviders">
                <FieldLabel for="provider">
                  {{ t('contacts.field.provider') }} ({{ t('field.optional') }})
                </FieldLabel>
                <Select
                  id="provider"
                  v-model="form.provider"
                  :disabled="isLoading"
                  @update:model-value="
                    (val) => {
                      if (val === 'none') {
                        form.provider = ''
                      }
                      form.provider = val as string
                    }
                  "
                >
                  <SelectTrigger class="w-full rounded-md border px-3 py-2 text-sm">
                    <SelectValue :placeholder="t('contacts.field.select_provider')" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">
                        — {{ t('contacts.field.any_provider') }} —
                      </SelectItem>
                      <SelectItem v-for="p in availableProviders" :key="p.key" :value="p.key">
                        {{ p.label }}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <p v-if="errors.provider" class="text-sm text-destructive">
                  {{ errors.provider }}
                </p>
              </Field>

              <Field>
                <FieldLabel for="count">
                  {{ t('tools.numbergenerator.field.count') }}
                </FieldLabel>
                <Input
                  id="count"
                  v-model.number="form.count"
                  type="number"
                  min="1"
                  max="1000"
                  :disabled="isLoading"
                />
                <FieldDescription>1 – 1000</FieldDescription>
                <p v-if="errors.count" class="text-sm text-destructive">
                  {{ errors.count }}
                </p>
              </Field>
            </FieldGroup>

            <Button type="submit" :disabled="isLoading" class="w-full">
              <Spinner v-if="isLoading" />
              {{
                isLoading
                  ? t('tools.numbergenerator.button.generating')
                  : t('tools.numbergenerator.button.generate')
              }}
            </Button>
          </form>
        </CardContent>
      </Card>

      <!-- Result -->
      <Card v-if="generatedNumbers.length">
        <CardHeader>
          <div class="flex items-start justify-between gap-4">
            <div>
              <CardTitle>{{ t('validator.view_results') }}</CardTitle>
              <CardDescription>
                {{ generatedNumbers.length }} {{ t('validator.numbers') }} ·
                {{ t('contacts.field.country') }}:
                <CountryFlag v-if="activeCountry" :code="activeCountry" />
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" @click="copyAll">
              <Copy class="mr-2 h-4 w-4" /> {{ t('common.copy_all') }}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ul class="max-h-96 divide-y overflow-y-auto rounded-md border">
            <li
              v-for="(num, i) in generatedNumbers"
              :key="num + i"
              class="flex items-center justify-between gap-4 px-3 py-2"
            >
              <span class="font-mono text-sm">{{ num }}</span>
              <Button variant="ghost" size="sm" @click="copyOne(num)">
                <ClipboardCheck v-if="copied === num" class="mr-1 h-4 w-4 text-green-600" />
                <Copy v-else class="mr-1 h-4 w-4" />
                {{ copied === num ? t('common.copied') : t('common.copy') }}
              </Button>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  </App>
</template>
