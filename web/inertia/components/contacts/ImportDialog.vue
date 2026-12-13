<script setup lang="ts">
import { FileText, Upload } from '@lucide/vue'
import { api, type ApiError } from '~/composables/useApi'
import type { ContactGroup, ContactImport } from './types'
import { countryOptions } from './countries'
import ImportProgress from './ImportProgress.vue'

const props = defineProps<{
  groups: ContactGroup[]
  countries: string[]
  defaultGroupId?: string | null
  /** Live state of imports, keyed by id (updated over realtime by the page). */
  imports: Record<string, ContactImport>
}>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ started: [record: ContactImport]; newGroup: [] }>()
const { t, currentLocale } = useTrans()

const mode = ref<'file' | 'text'>('file')
const file = ref<File | null>(null)
const text = ref('')
const groupId = ref('')
const country = ref('ID')
const error = ref<string | null>(null)
const saving = ref(false)
const currentId = ref<string | null>(null)
const dragging = ref(false)

const options = computed(() => countryOptions(props.countries, currentLocale.value))
const current = computed(() => (currentId.value ? props.imports[currentId.value] : null))
const lineCount = computed(() => text.value.split(/\r?\n/).filter((l) => l.trim()).length)

watch(open, (isOpen) => {
  if (!isOpen) return
  file.value = null
  text.value = ''
  error.value = null
  currentId.value = null
  groupId.value = props.defaultGroupId ?? ''
})

function pick(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

function drop(event: DragEvent) {
  dragging.value = false
  const f = event.dataTransfer?.files?.[0]
  if (f) file.value = f
}

async function submit() {
  error.value = null
  const form = new FormData()
  if (mode.value === 'file') {
    if (!file.value) return (error.value = t('contacts.import.choose_file'))
    form.append('file', file.value)
  } else {
    if (!text.value.trim()) return (error.value = t('contacts.import.empty'))
    form.append('text', text.value)
  }
  if (groupId.value) form.append('groupId', groupId.value)
  if (country.value) form.append('defaultCountry', country.value)

  saving.value = true
  try {
    const res = await api.post<{ import: ContactImport }>('/app/tools/contacts/imports', form)
    currentId.value = res.import.id
    emit('started', res.import)
  } catch (e) {
    const err = e as ApiError
    error.value = Object.values(err.fields ?? {})[0] ?? err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ t('contacts.import.title') }}</DialogTitle>
        <DialogDescription>{{ t('contacts.import.help') }}</DialogDescription>
      </DialogHeader>

      <ImportProgress v-if="current" :record="current" :groups="groups" />

      <form v-else class="flex flex-col gap-4" @submit.prevent="submit">
        <Tabs v-model="mode">
          <TabsList class="grid w-full grid-cols-2">
            <TabsTrigger value="file">{{ t('contacts.import.tab_file') }}</TabsTrigger>
            <TabsTrigger value="text">{{ t('contacts.import.tab_text') }}</TabsTrigger>
          </TabsList>
          <TabsContent value="file" class="pt-2">
            <label
              class="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-center transition hover:bg-accent"
              :class="dragging ? 'border-primary bg-accent' : ''"
              @dragover.prevent="dragging = true"
              @dragleave="dragging = false"
              @drop.prevent="drop"
            >
              <FileText v-if="file" class="h-8 w-8 text-primary" />
              <Upload v-else class="h-8 w-8 text-muted-foreground" />
              <span class="text-sm font-medium">
                {{ file ? file.name : t('contacts.import.drop') }}
              </span>
              <span class="text-xs text-muted-foreground">{{
                t('contacts.import.file_hint')
              }}</span>
              <input
                type="file"
                accept=".txt,.csv,text/plain,text/csv"
                class="sr-only"
                @change="pick"
              />
            </label>
          </TabsContent>
          <TabsContent value="text" class="pt-2">
            <Textarea
              v-model="text"
              :rows="8"
              class="font-mono text-sm max-h-37.5 overflow-y-auto resize-none"
              :placeholder="t('contacts.import.text_placeholder')"
            />
            <p class="mt-1 text-xs text-muted-foreground">
              {{ t('contacts.import.lines', { count: lineCount }) }}
            </p>
          </TabsContent>
        </Tabs>

        <div class="grid gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel for="import-group">{{ t('contacts.field.group') }}</FieldLabel>
            <div class="flex gap-2">
              <NativeSelect id="import-group" v-model="groupId" class="flex-1">
                <NativeSelectOption value="">{{
                  t('contacts.import.no_group')
                }}</NativeSelectOption>
                <NativeSelectOption v-for="g in groups" :key="g.id" :value="g.id">
                  {{ g.name }}
                </NativeSelectOption>
              </NativeSelect>
              <Button type="button" variant="outline" size="icon" @click="emit('newGroup')"
                >+</Button
              >
            </div>
          </Field>
          <Field>
            <FieldLabel for="import-country">{{ t('contacts.import.default_country') }}</FieldLabel>
            <NativeSelect id="import-country" v-model="country">
              <NativeSelectOption v-for="o in options" :key="o.code" :value="o.code">
                {{ o.label }}
              </NativeSelectOption>
            </NativeSelect>
          </Field>
        </div>
        <p class="text-xs text-muted-foreground">{{ t('contacts.import.format_help') }}</p>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="open = false">{{
            t('common.cancel')
          }}</Button>
          <Button type="submit" :disabled="saving">
            <Spinner v-if="saving" /> {{ t('contacts.import.start') }}
          </Button>
        </DialogFooter>
      </form>

      <DialogFooter v-if="current">
        <Button @click="open = false">{{ t('common.close') }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
