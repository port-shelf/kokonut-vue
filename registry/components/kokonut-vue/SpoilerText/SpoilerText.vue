<!--
  Spoiler Text: a group chat where two messages hide a spoiler. Click a hidden patch to reveal it; "Hide again" puts the specks back.
  Ported from Kokonut UI's spoiler-text (https://kokonutui.com/docs/texts/spoiler-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Spoiler from './Spoiler.vue'

export interface SpoilerTextProps {
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SpoilerTextProps>(), {
  class: undefined,
})

// Interpolated so the spoiler's box has no stray leading or trailing space.
const SPOILER_A = 'the lighthouse keeper had been writing the letters all along'
const SPOILER_B = 'doesn\'t make it off the island'

// Remounting the spoilers is the simplest way to hide them all again.
const round = ref(0)
const shown = ref(0)

function onReveal(): void {
  shown.value += 1
}

function hideAgain(): void {
  round.value += 1
  shown.value = 0
}
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="mb-3 flex items-center justify-between">
      <p class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
        # the-finale
      </p>
      <button
        :class="cn(
          'rounded-md px-2 py-1 text-xs text-zinc-500 transition-[color,background-color,opacity] duration-150 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100',
          shown === 0 && 'pointer-events-none opacity-0',
        )"
        :tabindex="shown === 0 ? -1 : undefined"
        type="button"
        @click="hideAgain"
      >
        Hide again
      </button>
    </div>
    <ul class="flex flex-col gap-3">
      <li class="flex gap-2.5">
        <span
          aria-hidden="true"
          class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-medium text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
        >M</span>
        <div class="min-w-0">
          <p class="flex items-baseline gap-2">
            <span class="font-medium text-sm text-zinc-900 dark:text-zinc-100">Maya</span>
            <span class="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">21:04</span>
          </p>
          <p class="text-[15px] text-zinc-700 leading-6 dark:text-zinc-300">
            Finished the finale last night. I'm still not over it.
          </p>
        </div>
      </li>
      <li class="flex gap-2.5">
        <span
          aria-hidden="true"
          class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-medium text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
        >J</span>
        <div class="min-w-0">
          <p class="flex items-baseline gap-2">
            <span class="font-medium text-sm text-zinc-900 dark:text-zinc-100">Jun</span>
            <span class="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">21:06</span>
          </p>
          <p class="text-[15px] text-zinc-700 leading-6 dark:text-zinc-300">
            Same. When it turned out <Spoiler :key="`a${round}`" @revealed-change="onReveal">
              {{ SPOILER_A }}
            </Spoiler> I had to pause it for a minute.
          </p>
        </div>
      </li>
      <li class="flex gap-2.5">
        <span
          aria-hidden="true"
          class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 font-medium text-xs text-white dark:bg-zinc-100 dark:text-zinc-900"
        >Y</span>
        <div class="min-w-0">
          <p class="flex items-baseline gap-2">
            <span class="font-medium text-sm text-zinc-900 dark:text-zinc-100">You</span>
            <span class="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">21:07</span>
          </p>
          <p class="text-[15px] text-zinc-700 leading-6 dark:text-zinc-300">
            Don't. I'm two episodes behind and I know someone <Spoiler :key="`b${round}`" @revealed-change="onReveal">
              {{ SPOILER_B }}
            </Spoiler> already.
          </p>
        </div>
      </li>
    </ul>
  </div>
</template>
