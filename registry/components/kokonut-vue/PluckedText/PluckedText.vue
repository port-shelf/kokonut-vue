<!--
  Plucked Text: a headline sitting on a string you can pluck, strum and let ring.
  Ported from Kokonut UI's plucked-text (https://kokonutui.com/docs/texts/plucked-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { setupPluckedText } from './plucked-text'

export interface PluckedTextProps {
  /** The line of text that sits on the string. Keep it to one line. */
  text?: string
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
  /** How taut the string is. Higher rings faster and settles sooner. */
  tension?: number
  /** Strum the string when the cursor sweeps across it, not only on drag. */
  strum?: boolean
}

const props = withDefaults(defineProps<PluckedTextProps>(), {
  text: 'Good vibrations',
  class: undefined,
  tension: 1,
  strum: true,
})

const stageRef = useTemplateRef<HTMLElement>('stage')
const lettersRef = useTemplateRef<HTMLElement>('letters')
const svgRef = useTemplateRef<SVGSVGElement>('svg')
const pathRef = useTemplateRef<SVGPathElement>('path')
const ghostRef = useTemplateRef<SVGPathElement>('ghost')

const chars = computed(() => Array.from(props.text))

let cleanup: (() => void) | undefined
function run(): void {
  cleanup?.()
  cleanup = undefined
  const stage = stageRef.value
  const lettersEl = lettersRef.value
  const svg = svgRef.value
  const path = pathRef.value
  const ghost = ghostRef.value
  if (!(stage && lettersEl && svg && path && ghost))
    return
  cleanup = setupPluckedText(
    { stage, lettersEl, svg, path, ghost },
    { tension: props.tension, strum: props.strum },
  )
}
onMounted(run)
watch(() => [props.text, props.tension, props.strum], run, { flush: 'post' })
onBeforeUnmount(() => {
  cleanup?.()
  cleanup = undefined
})
</script>

<template>
  <div :class="cn('@container flex w-full justify-center', props.class)">
    <div
      ref="stage"
      class="group/pluck relative cursor-grab touch-none select-none px-[0.5em] py-[0.7em] font-semibold text-[clamp(2rem,11cqi,6rem)] text-zinc-900 leading-none tracking-tight data-[grabbing]:cursor-grabbing dark:text-zinc-100"
    >
      <span class="sr-only">{{ text }}</span>
      <span ref="letters" aria-hidden="true" class="relative block whitespace-pre"><span
        v-for="(char, index) in chars"
        :key="index"
        class="inline-block origin-[50%_100%] will-change-transform"
      >{{ char }}</span><span class="inline-block h-0 w-0" /></span>
      <!-- The string runs along the baseline, pinned at both ends. -->
      <svg
        ref="svg"
        aria-hidden="true"
        class="pointer-events-none absolute left-[0.25em] h-px w-[calc(100%-0.5em)] overflow-visible text-zinc-400 dark:text-zinc-600"
        style="top: var(--pluck-baseline, 1.56em)"
      >
        <path
          ref="ghost"
          class="opacity-30"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="1.5"
        />
        <path
          ref="path"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="1.5"
        />
      </svg>
      <span
        aria-hidden="true"
        class="pointer-events-none absolute left-[0.25em] size-[0.12em] -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-400 dark:bg-zinc-600"
        style="top: var(--pluck-baseline, 1.56em)"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute right-[0.25em] size-[0.12em] translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-400 dark:bg-zinc-600"
        style="top: var(--pluck-baseline, 1.56em)"
      />
    </div>
  </div>
</template>
