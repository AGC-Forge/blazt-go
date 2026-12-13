<script setup lang="ts">
import { Check, ChevronsUpDown, Search } from '@lucide/vue'
import { cn } from 'cn'
import CountryFlag from '~/components/CountryFlag.vue'

type Option = { code: string; label: string }

const props = withDefaults(
  defineProps<{
    options: Option[]
    id?: string
    class?: string
    /** Shown first with an empty value, e.g. "All countries". */
    emptyLabel?: string
    placeholder?: string
    disabled?: boolean
  }>(),
  { id: undefined, class: undefined, emptyLabel: undefined, placeholder: undefined }
)
const model = defineModel<string>({ default: '' })
const { t } = useTrans()

const open = ref(false)
const query = ref('')
const searchInput = ref<HTMLInputElement | null>(null)

const selected = computed(() => props.options.find((o) => o.code === model.value) ?? null)
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return props.options
  // Exact code first ("my"), then names that start with the query, then the rest.
  const rank = (o: Option) => {
    const name = o.label.toLowerCase()
    if (o.code.toLowerCase() === q) return 0
    if (name.startsWith(q)) return 1
    return name.includes(q) ? 2 : 3
  }
  return props.options
    .map((o) => ({ o, r: rank(o) }))
    .filter((x) => x.r < 3)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.o)
})

watch(open, async (isOpen) => {
  if (!isOpen) return
  query.value = ''
  await nextTick()
  searchInput.value?.focus()
  document
    .querySelector(`[data-country-option="${model.value}"]`)
    ?.scrollIntoView({ block: 'nearest' })
})

function pick(code: string) {
  model.value = code
  open.value = false
}

function onEnter() {
  if (filtered.value[0]) pick(filtered.value[0].code)
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        :id="id"
        type="button"
        variant="outline"
        role="combobox"
        :aria-expanded="open"
        :disabled="disabled"
        :class="cn('w-full justify-between gap-2 px-3 font-normal', props.class)"
      >
        <span class="flex min-w-0 items-center gap-2">
          <CountryFlag v-if="selected" :code="selected.code" />
          <span class="truncate" :class="selected ? '' : 'text-muted-foreground'">
            {{ selected?.label ?? emptyLabel ?? placeholder ?? t('common.select_country') }}
          </span>
        </span>
        <ChevronsUpDown class="h-4 w-4 shrink-0 opacity-50" />
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-(--reka-popover-trigger-width) min-w-56 p-0" align="start">
      <div class="flex items-center gap-2 border-b px-3">
        <Search class="h-4 w-4 shrink-0 opacity-50" />
        <input
          ref="searchInput"
          v-model="query"
          class="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          :placeholder="t('common.search_country')"
          @keydown.enter.prevent="onEnter"
        />
      </div>
      <div class="max-h-64 overflow-y-auto p-1" role="listbox">
        <button
          v-if="emptyLabel && !query"
          type="button"
          role="option"
          :aria-selected="!model"
          class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
          @click="pick('')"
        >
          <span class="flex-1">{{ emptyLabel }}</span>
          <Check v-if="!model" class="h-4 w-4" />
        </button>
        <button
          v-for="o in filtered"
          :key="o.code"
          type="button"
          role="option"
          :aria-selected="o.code === model"
          :data-country-option="o.code"
          class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
          :class="o.code === model ? 'bg-accent/60' : ''"
          @click="pick(o.code)"
        >
          <CountryFlag :code="o.code" />
          <span class="min-w-0 flex-1 truncate">{{ o.label }}</span>
          <span class="text-xs text-muted-foreground">{{ o.code }}</span>
          <Check v-if="o.code === model" class="h-4 w-4" />
        </button>
        <p v-if="!filtered.length" class="px-2 py-6 text-center text-sm text-muted-foreground">
          {{ t('validator.no_results') }}
        </p>
      </div>
    </PopoverContent>
  </Popover>
</template>
