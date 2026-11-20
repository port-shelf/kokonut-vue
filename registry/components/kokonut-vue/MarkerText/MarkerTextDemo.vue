<!--
  Marker Text: a headline and a paragraph with five kinds of hand-drawn marks. They draw once when the text scrolls into view; "Replay" draws them again.
  Ported from Kokonut UI's marker-text (https://kokonutui.com/docs/texts/marker-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { RotateCcw } from '@lucide/vue'
import { ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Mark from './Mark.vue'
import MarkerText from './MarkerText.vue'

export interface MarkerTextDemoProps {
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<MarkerTextDemoProps>(), {
  class: undefined,
})

const round = ref(0)
const done = ref(false)

function replay(): void {
  done.value = false
  round.value += 1
}
</script>

<template>
  <div :class="cn('w-full max-w-xl px-2 py-6', props.class)">
    <MarkerText
      :key="round"
      class="text-zinc-900 dark:text-zinc-100"
      :show="round === 0 ? undefined : true"
      @drawn="done = true"
    >
      <h2 class="text-balance font-semibold text-3xl leading-[1.15] tracking-tight sm:text-[2.6rem]">
        Notes that keep up with <Mark>how fast you think</Mark>.
      </h2>
      <p class="mt-6 text-[17px] text-zinc-600 leading-8 dark:text-zinc-400">
        Every edit syncs <Mark type="underline">the moment you stop typing</Mark>, search opens
        in <Mark type="circle">under a second</Mark>, and your notes live in a <Mark type="box">plain folder</Mark> you own. No accounts, no <Mark type="strike">monthly fee</Mark> lock-in.
      </p>
    </MarkerText>
    <button
      :class="cn(
        'mt-8 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-[13px] text-zinc-500 transition-[color,opacity] duration-200 hover:text-zinc-900 dark:hover:text-zinc-100',
        done ? 'opacity-100' : 'pointer-events-none opacity-0',
      )"
      :disabled="!done"
      type="button"
      @click="replay"
    >
      <RotateCcw class="size-3.5" />
      Replay
    </button>
  </div>
</template>
