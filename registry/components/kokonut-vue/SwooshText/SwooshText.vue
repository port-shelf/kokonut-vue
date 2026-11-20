<!--
  Extruded Text (Swoosh Text): zinc 3D extruded text lit by the pointer, with letters that press in like keycaps.
  Ported from Kokonut UI's swoosh-text (https://kokonutui.com/docs/texts/swoosh-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { SwooshTextElement } from './swoosh-text'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { setupExtrusion, splitGraphemes, splitWords } from './swoosh-text'
import SwooshLetter from './SwooshLetter.vue'

export interface SwooshTextProps {
  /** Text to render. */
  text?: string
  /** Element to render, e.g. "h1" for a heading. */
  as?: SwooshTextElement
  /** Stacked layers behind each letter (clamped to 6-16). */
  depth?: number
  /** Total extrusion length, in em. */
  length?: number
  /** Optional color for the deepest layer only, e.g. "#f97316". */
  accent?: string
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SwooshTextProps>(), {
  text: 'Extruded',
  as: 'div',
  depth: 12,
  length: 0.2,
  accent: undefined,
})

const rootRef = useTemplateRef<HTMLElement>('root')
const layers = computed(() => Math.round(Math.min(16, Math.max(6, props.depth))))
const step = computed(() => props.length / layers.value)
const words = computed(() => splitWords(props.text).map(word => splitGraphemes(word)))

let cleanup: (() => void) | undefined
function run(): void {
  cleanup?.()
  cleanup = undefined
  const root = rootRef.value
  if (root) {
    cleanup = setupExtrusion(root, props.text, layers.value, step.value)
  }
}
onMounted(run)
// Re-measure after the DOM updated. A changed accent re-renders the letters
// and resets their transforms, so it restarts the simulation too.
watch(() => [props.text, layers.value, step.value, props.accent], run, { flush: 'post' })
onBeforeUnmount(() => {
  cleanup?.()
  cleanup = undefined
})
</script>

<template>
  <component
    :is="as"
    ref="root"
    :class="cn(
      'relative touch-manipulation select-none font-bold text-5xl tracking-tight',
      '[--ex-face:var(--color-zinc-900)] [--ex-far:var(--color-zinc-600)] [--ex-near:var(--color-zinc-300)]',
      'dark:[--ex-face:var(--color-zinc-50)] dark:[--ex-far:var(--color-zinc-700)] dark:[--ex-near:var(--color-zinc-400)]',
      props.class,
    )"
  >
    <span class="sr-only">{{ text }}</span>
    <span aria-hidden="true">
      <span v-for="(word, w) in words" :key="w">{{ w > 0 ? ' ' : '' }}<span class="inline-block whitespace-nowrap"><SwooshLetter
        v-for="(char, c) in word"
        :key="c"
        :accent="accent"
        :char="char"
        :depth="layers"
        :step="step"
      /></span></span>
    </span>
  </component>
</template>
