<!--
  The bar's review state: version pager, Try again, Discard and Accept.
  Ported from the ReviewBar helper in Kokonut UI's ai-inline-edit (https://kokonutui.com/docs/ai/ai-inline-edit, MIT).
-->
<script setup lang="ts">
import { ChevronLeft, ChevronRight, RotateCw } from '@lucide/vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  label: string
  /** The shortcut's modifier key: ⌘ on Apple devices, Ctrl elsewhere. */
  mod: string
  /** How many versions the rewrite has. */
  count: number
  /** Index of the version on show. */
  version: number
  /** The rewrite matches the selection, so there is nothing to accept. */
  unchanged: boolean
  /** Receives the Accept button so the parent can focus it. */
  setAccept: (node: unknown) => void
  /** Receives the Discard button so the parent can focus it. */
  setDiscard: (node: unknown) => void
}>()

const emit = defineEmits<{
  /** Called with the index of the version to show. */
  version: [index: number]
  /** Called when Try again is pressed. */
  again: []
  /** Called when Discard is pressed. */
  discard: []
  /** Called when Accept is pressed. */
  accept: []
}>()

const ghost = 'flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] text-zinc-600 outline-hidden transition-colors duration-100 hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200 focus-visible:ring-2 focus-visible:ring-zinc-500 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-300 dark:focus-visible:ring-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-white'
</script>

<template>
  <div class="flex h-11 items-center gap-1 pr-1.5 pl-2">
    <div v-if="count > 1" class="flex shrink-0 items-center text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">
      <button
        aria-label="Previous version"
        :class="cn(ghost, 'px-1')"
        :disabled="version === 0"
        type="button"
        @click="emit('version', version - 1)"
      >
        <ChevronLeft class="size-3.5" />
      </button>
      {{ `${version + 1}/${count}` }}
      <button
        aria-label="Next version"
        :class="cn(ghost, 'px-1')"
        :disabled="version === count - 1"
        type="button"
        @click="emit('version', version + 1)"
      >
        <ChevronRight class="size-3.5" />
      </button>
    </div>
    <p
      :class="cn(
        'min-w-0 truncate text-[12px] text-zinc-500 dark:text-zinc-400',
        count > 1 ? 'pl-0.5' : 'pl-1',
      )"
    >
      {{ label }}
    </p>
    <div class="ml-auto flex shrink-0 items-center gap-0.5">
      <button
        aria-label="Try again"
        :class="ghost"
        title="Try again"
        type="button"
        @click="emit('again')"
      >
        <RotateCw class="size-3.5" />
      </button>
      <button
        :ref="setDiscard"
        :class="ghost"
        type="button"
        @click="emit('discard')"
      >
        Discard
      </button>
      <button
        :ref="setAccept"
        class="flex h-7 items-center gap-1.5 rounded-full bg-zinc-900 px-2.5 font-medium text-[12px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-1 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:focus-visible:ring-white/40 dark:focus-visible:ring-offset-zinc-800 dark:hover:bg-zinc-200"
        :disabled="unchanged"
        type="button"
        @click="emit('accept')"
      >
        Accept
        <kbd class="font-sans text-[11px] opacity-60">{{ `${mod}↵` }}</kbd>
      </button>
    </div>
  </div>
</template>
