<!-- The presence radios: Online, Away and Do not disturb. -->
<script setup lang="ts">
import type { AccountStatus } from './profile'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { STATUSES } from './profile'

defineProps<{
  /** The chosen status. */
  status: AccountStatus
}>()

const emit = defineEmits<{
  /** Called with the status that was picked. */
  change: [status: AccountStatus]
}>()
</script>

<template>
  <fieldset
    aria-label="Status"
    class="m-0 flex min-w-0 items-center justify-between border-0 py-1 pr-1 pl-2.5"
  >
    <span class="text-sm text-zinc-500 dark:text-zinc-400">Status</span>
    <span class="flex">
      <button
        v-for="entry in STATUSES"
        :key="entry.id"
        :aria-checked="entry.id === status"
        :aria-label="entry.name"
        class="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-500 outline-none transition-colors duration-100 focus:bg-zinc-100 focus:text-zinc-600 aria-checked:text-zinc-900 dark:text-zinc-400 dark:aria-checked:text-zinc-100 dark:focus:bg-zinc-800"
        data-menu-item=""
        data-row="status"
        role="menuitemradio"
        tabindex="-1"
        type="button"
        @click="emit('change', entry.id)"
      >
        <span
          :class="cn(
            'size-2 rounded-full transition-colors duration-200',
            entry.id === status ? entry.dot : 'bg-zinc-300 dark:bg-zinc-600',
          )"
        />{{ entry.label }}
      </button>
    </span>
  </fieldset>
</template>
