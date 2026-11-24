<!--
  Dot Field: a halftone dot membrane that ripples behind a swipe and rings out from a click.
  Ported from Kokonut UI's dot-field (https://kokonutui.com/docs/backgrounds/dot-field, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createDotField } from './dotField'

export interface DotFieldProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Distance between dots, in px. */
  spacing?: number
  /** Let a swipe push the dots and a click send a shockwave. */
  interactive?: boolean
  /** Seed for the halftone pattern, so a page always opens on the same one. */
  seed?: number
}

const props = withDefaults(defineProps<DotFieldProps>(), {
  spacing: 16,
  interactive: true,
  seed: 7,
})

defineSlots<{
  /** Content shown over the field. Provide an empty slot for a bare background. */
  default?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')

let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const canvas = canvasRef.value
  if (!(root && canvas)) {
    return
  }
  return createDotField(root, canvas, {
    spacing: props.spacing,
    interactive: props.interactive,
    seed: props.seed,
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.spacing, props.interactive, props.seed], () => {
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
      'relative flex min-h-[560px] w-full items-center justify-center overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <!-- Faded out at the edges so the field sits into the page around it. -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <!-- Fade at the edges, and quieter in the middle where the content usually sits so text stays easy to read. -->
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-500 ease-out"
        style="mask-image: radial-gradient(ellipse 75% 70% at 50% 50%, #000 40%, transparent 100%), radial-gradient(ellipse 34% 22% at 50% 50%, rgb(0 0 0 / 0.35), #000 100%); mask-composite: intersect;"
      />
    </div>
    <slot v-if="$slots.default" />
    <div
      v-else
      class="relative flex max-w-xl flex-col items-center gap-4 px-6 text-center"
    >
      <h2 class="font-semibold text-4xl tracking-tight sm:text-5xl">
        Leave a mark
      </h2>
      <p class="max-w-sm text-base text-zinc-800 dark:text-zinc-100">
        A halftone membrane. Swipe fast to leave a wake, click to send a
        shockwave through it.
      </p>
    </div>
  </div>
</template>
