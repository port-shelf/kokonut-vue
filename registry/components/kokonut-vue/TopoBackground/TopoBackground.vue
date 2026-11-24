<!--
  Topo Background: a living contour map that drifts, rises under the cursor and ripples on click.
  Ported from Kokonut UI's topo-background (https://kokonutui.com/docs/backgrounds/topo-background, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createTopoBackground } from './topoBackground'

export interface TopoBackgroundProps {
  /**
   * Extra classes for the root. The map draws on a transparent canvas, so
   * `class="bg-transparent"` lays it over your own page background.
   */
  class?: HTMLAttributes['class']
  /** Height difference between two contour lines. Lower draws more lines. */
  interval?: number
  /** How fast the terrain drifts. 0 holds it still. */
  speed?: number
  /** Raise a hill under the cursor and send a ripple on click. */
  interactive?: boolean
  /** Seed for the terrain, so a page always opens on the same map. */
  seed?: number
  /** Print elevations on the index contours, as on a survey map. */
  labels?: boolean
}

const props = withDefaults(defineProps<TopoBackgroundProps>(), {
  interval: 0.07,
  speed: 1,
  interactive: true,
  seed: 26,
  labels: true,
})

defineSlots<{
  /** Content shown over the map. Provide an empty slot for a bare background. */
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
  return createTopoBackground(root, canvas, {
    interval: props.interval,
    speed: props.speed,
    interactive: props.interactive,
    seed: props.seed,
    labels: props.labels,
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.interval, props.speed, props.interactive, props.seed, props.labels], () => {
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
    <!-- Faded out top and bottom so the map sits into the page around it. -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-500 ease-out"
        style="mask-image: linear-gradient(to bottom, transparent, #000 18%, #000 82%, transparent);"
      />
    </div>
    <slot v-if="$slots.default" />
    <div
      v-else
      class="relative flex max-w-xl flex-col items-center gap-4 px-6 text-center"
    >
      <!-- A plain paragraph: the page that uses this decides its own h1. -->
      <p class="text-balance font-semibold text-4xl text-zinc-900 tracking-tight sm:text-5xl dark:text-zinc-100">
        Find your footing
      </p>
      <p class="max-w-sm text-base text-zinc-500 dark:text-zinc-400">
        A living contour map. Move the cursor to raise a hill, click to send a
        ripple across it.
      </p>
    </div>
  </div>
</template>
