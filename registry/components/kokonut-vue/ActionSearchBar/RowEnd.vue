<!-- What sits at the end of a row: progress, a check, a chevron, an arrow or the shortcut. -->
<script setup lang="ts">
import type { CommandItem, RunStatus } from './command'
import { ArrowUpRight, Check, ChevronRight, LoaderCircle } from '@lucide/vue'
import Kbd from './Kbd.vue'

defineProps<{
  /** The row's item. */
  item: CommandItem
  /** The row's run progress, when it is the one running. */
  status: RunStatus | undefined
}>()
</script>

<template>
  <LoaderCircle
    v-if="status === 'pending'"
    aria-hidden="true"
    class="size-4 animate-spin text-zinc-500 dark:text-zinc-400"
  />
  <Check
    v-else-if="status === 'done'"
    aria-hidden="true"
    class="size-4 text-zinc-900 dark:text-zinc-100"
  />
  <ChevronRight
    v-else-if="item.children"
    aria-hidden="true"
    class="size-4 text-zinc-400"
  />
  <ArrowUpRight
    v-else-if="item.href"
    aria-hidden="true"
    class="size-4 text-zinc-400"
  />
  <span
    v-else-if="item.shortcut"
    aria-hidden="true"
    class="flex gap-0.5"
  >
    <Kbd v-for="key in item.shortcut" :key="key">{{ key }}</Kbd>
  </span>
</template>
