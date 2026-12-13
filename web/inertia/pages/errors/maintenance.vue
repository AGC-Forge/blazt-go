<script setup lang="ts">
import { Wrench } from '@lucide/vue'
import MetaHead from '@/components/MetaHead.vue'

defineProps<{ message: string }>()
const { t } = useTrans()
</script>

<template>
  <MetaHead :title="t('maintenance.title')" />
  <div class="flex min-h-screen w-full items-center justify-center p-6">
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon"><Wrench /></EmptyMedia>
        <EmptyTitle>{{ t('maintenance.title') }}</EmptyTitle>
        <EmptyDescription class="whitespace-pre-line">{{ message }}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <form method="post" action="/logout">
          <Button type="submit" variant="outline">{{ t('maintenance.logout') }}</Button>
        </form>
      </EmptyContent>
    </Empty>
  </div>
</template>
