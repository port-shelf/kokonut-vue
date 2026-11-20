<!--
  Cradle Text: a headline hung like a Newton's cradle, so a knock on one letter clacks through the word.
  Ported from Kokonut UI's cradle-text (https://kokonutui.com/docs/texts/cradle-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { setupCradleText } from './cradle-text'

export interface CradleTextProps {
  /** The line of letters hung from the rail. Keep it to one line. */
  text?: string
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
  /** Lift the first letter and let it go once, the first time it's seen. */
  intro?: boolean
  /** How much speed a collision keeps, 0 to 1. Steel is about 0.95. */
  bounce?: number
}

const props = withDefaults(defineProps<CradleTextProps>(), {
  text: 'Momentum',
  class: undefined,
  intro: true,
  bounce: 0.97,
})

const stageRef = useTemplateRef<HTMLElement>('stage')
const lettersRef = useTemplateRef<HTMLElement>('letters')
const railRef = useTemplateRef<HTMLElement>('rail')

const chars = computed(() => Array.from(props.text))

let cleanup: (() => void) | undefined
function run(): void {
  cleanup?.()
  cleanup = undefined
  const stage = stageRef.value
  const lettersEl = lettersRef.value
  const rail = railRef.value
  if (!(stage && lettersEl && rail))
    return
  cleanup = setupCradleText({ stage, lettersEl, rail }, { intro: props.intro, bounce: props.bounce })
}
onMounted(run)
watch(() => [props.text, props.intro, props.bounce], run, { flush: 'post' })
onBeforeUnmount(() => {
  cleanup?.()
  cleanup = undefined
})
</script>

<template>
  <div :class="cn('@container flex w-full justify-center', props.class)">
    <div
      ref="stage"
      class="relative cursor-grab touch-pan-y select-none px-[0.9em] pt-[1.5em] pb-[0.45em] font-semibold text-[clamp(2rem,11cqi,6rem)] text-zinc-900 leading-none tracking-tight data-[grabbing]:cursor-grabbing motion-reduce:cursor-default dark:text-zinc-100"
    >
      <span class="sr-only">{{ text }}</span>
      <!-- The rail the letters hang from. -->
      <span
        ref="rail"
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 top-[0.3em] h-px bg-zinc-300 dark:bg-zinc-700"
      />
      <span ref="letters" aria-hidden="true" class="relative block whitespace-pre"><template v-for="(char, index) in chars" :key="index"><span v-if="char === ' '" class="inline-block w-[0.32em]" /><span v-else class="relative inline-block origin-top-left will-change-transform" :data-letter="char"><span class="absolute w-px bg-zinc-300 dark:bg-zinc-600" />{{ char }}</span></template><span class="inline-block h-0 w-0" /></span>
    </div>
  </div>
</template>
