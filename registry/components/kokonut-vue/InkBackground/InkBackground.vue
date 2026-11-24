<!--
  Ink Background: a hero written in ink on water (WebGL fluid simulation).
  Ported from Kokonut UI's ink-background (https://kokonutui.com/docs/backgrounds/ink-background, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createInkBackground } from './inkBackground'

export interface InkBackgroundProps {
  /** The headline written in ink. It bleeds when stirred and gathers again. */
  text?: string
  /**
   * Color of the ink a click drops. Leave it out for the same ink as the
   * headline.
   */
  accent?: string
  /** Set false for a still backdrop. */
  interactive?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<InkBackgroundProps>(), {
  text: 'Write freely.',
  interactive: true,
})

defineSlots<{
  /** Content over the ink, under the headline. Provide an empty slot for a bare background. */
  default?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
const paperRef = useTemplateRef<HTMLSpanElement>('paper')
const inkRef = useTemplateRef<HTMLSpanElement>('ink')
const failed = ref(false)
const contentTop = ref<number | null>(null)

let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const canvas = canvasRef.value
  const paper = paperRef.value
  const ink = inkRef.value
  if (!(root && canvas && paper && ink)) {
    return
  }
  return createInkBackground(root, canvas, paper, ink, {
    text: props.text,
    accent: props.accent,
    interactive: props.interactive,
    onFail: () => {
      failed.value = true
    },
    onContentTop: (top) => {
      contentTop.value = top
    },
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.text, props.accent, props.interactive], () => {
  teardown?.()
  teardown = setup()
})

onBeforeUnmount(() => {
  teardown?.()
  teardown = undefined
})
</script>

<template>
  <div
    ref="root"
    :class="cn(
      'relative min-h-[560px] w-full touch-pan-y overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <!-- Theme colors for the shader: the paper and the ink. -->
    <span ref="paper" class="hidden text-white dark:text-zinc-950" />
    <span ref="ink" class="hidden text-zinc-900 dark:text-zinc-100" />
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-500 ease-out"
      />
    </div>
    <h2
      :class="cn(
        failed
          ? 'absolute inset-x-0 top-[40%] -translate-y-1/2 text-balance px-6 text-center font-semibold text-5xl tracking-tight sm:text-7xl'
          : 'sr-only',
      )"
    >
      {{ props.text }}
    </h2>
    <div
      class="pointer-events-none absolute inset-x-0 flex justify-center px-6"
      :style="{ top: contentTop === null ? '62%' : `${contentTop}px` }"
    >
      <slot v-if="$slots.default" />
      <div v-else class="flex max-w-md flex-col items-center gap-6 text-center">
        <p class="text-balance text-base text-zinc-500 leading-relaxed dark:text-zinc-400">
          A quiet page for first drafts. Nothing to set up, nothing to sync. Stir
          the ink and it settles back.
        </p>
        <div class="pointer-events-auto flex items-center gap-2">
          <a
            class="inline-flex h-10 items-center rounded-full bg-zinc-900 px-5 font-medium text-sm text-white transition-colors duration-150 hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            href="#start"
          >
            Start writing
          </a>
          <a
            class="inline-flex h-10 items-center rounded-full px-4 font-medium text-sm text-zinc-600 transition-colors duration-150 hover:bg-zinc-900/5 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-100"
            href="#tour"
          >
            See how it works
          </a>
        </div>
      </div>
    </div>
  </div>
</template>
