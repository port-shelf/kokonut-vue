<!--
  Background Paths: a ribbon of lines in one color that keeps flowing at any size and parts around the cursor.
  Ported from Kokonut UI's background-paths (https://kokonutui.com/docs/backgrounds/background-paths, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createBackgroundPaths } from './backgroundPaths'

export interface BackgroundPathsProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Number of lines, shared across the three depth layers. */
  count?: number
  /** How far the ribbon fans out, as a share of the height. */
  spread?: number
  /** Tilt of the ribbon, in degrees. */
  angle?: number
  /** How fast the ribbon flows. 0 holds it still. */
  speed?: number
  /** Part the lines around the cursor. */
  interactive?: boolean
}

const props = withDefaults(defineProps<BackgroundPathsProps>(), {
  count: 42,
  spread: 1,
  angle: -8,
  speed: 1,
  interactive: true,
})

defineSlots<{
  /** Content shown over the lines. Provide an empty slot for a bare background. */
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
  return createBackgroundPaths(root, canvas, {
    count: props.count,
    spread: props.spread,
    angle: props.angle,
    speed: props.speed,
    interactive: props.interactive,
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.count, props.spread, props.angle, props.speed, props.interactive], () => {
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
    <!-- Faded at the top and bottom, and quieter behind centered content. -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0"
      style="mask-image: linear-gradient(to bottom, transparent, #000 15%, #000 85%, transparent), radial-gradient(ellipse 40% 32% at 50% 50%, rgb(0 0 0 / 0.3), #000); mask-composite: intersect; -webkit-mask-composite: source-in;"
    >
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-500 ease-out"
      />
    </div>
    <slot v-if="$slots.default" />
    <div
      v-else
      class="relative flex max-w-xl flex-col items-center gap-4 px-6 text-center"
    >
      <h2 class="font-semibold text-4xl tracking-tight sm:text-5xl">
        Calm by default
      </h2>
      <p class="max-w-sm text-base text-zinc-500 dark:text-zinc-400">
        A ribbon of lines that keeps flowing in one color, at any size. Move the
        cursor through it and the lines part around you.
      </p>
    </div>
  </div>
</template>
