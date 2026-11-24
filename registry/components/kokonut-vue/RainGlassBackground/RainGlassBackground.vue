<!--
  Rain Glass Background: a hero seen through a rainy window (WebGL2 drops and fog over a photo).
  Ported from Kokonut UI's rain-glass-background (https://kokonutui.com/docs/backgrounds/rain-glass-background, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createRainGlassBackground } from './rainGlassBackground'

export interface RainGlassBackgroundProps {
  /** The view behind the window. Served with CORS so WebGL can read it. */
  src?: string
  /** The headline. */
  title?: string
  /** How hard it rains, from 0 (a few drops) to 1 (a downpour). */
  rain?: number
  /** Set false for a window you can't wipe. */
  interactive?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<RainGlassBackgroundProps>(), {
  src: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1800&q=80&auto=format&fit=crop',
  title: 'Stay in when it rains.',
  rain: 0.6,
  interactive: true,
})

defineSlots<{
  /** Content under the headline. Provide an empty slot for a bare background. */
  default?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
const fogRef = useTemplateRef<HTMLSpanElement>('fog')

let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const canvas = canvasRef.value
  const fog = fogRef.value
  if (!(root && canvas && fog)) {
    return
  }
  return createRainGlassBackground(root, canvas, fog, {
    src: props.src,
    rain: props.rain,
    interactive: props.interactive,
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.src, props.rain, props.interactive], () => {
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
      'relative min-h-[560px] w-full touch-pan-y select-none overflow-hidden bg-zinc-200 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-50',
      props.class,
    )"
  >
    <!-- Theme color for the shader: the fog on the glass. -->
    <span ref="fog" class="hidden text-[#e9edef] dark:text-[#14181b]" />
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-700 ease-out"
      />
    </div>
    <div class="relative flex min-h-[560px] flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <h2 class="max-w-3xl text-balance font-semibold text-5xl tracking-[-0.045em] sm:text-7xl [text-shadow:0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7] dark:[text-shadow:0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b]">
        {{ props.title }}
      </h2>
      <slot v-if="$slots.default" />
      <template v-else>
        <p class="max-w-md text-balance text-base text-zinc-700 leading-relaxed dark:text-zinc-300 [text-shadow:0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7] dark:[text-shadow:0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b]">
          Cabins two hours from the city, with a wood stove, a deep bath and no
          signal. Wipe the glass to look outside.
        </p>
        <div class="flex items-center gap-2">
          <a
            class="inline-flex h-10 items-center rounded-full bg-zinc-900 px-5 font-medium text-sm text-white transition-colors duration-150 hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            href="#book"
          >
            Find a weekend
          </a>
          <a
            class="inline-flex h-10 items-center rounded-full px-4 font-medium text-sm text-zinc-700 transition-colors duration-150 hover:bg-zinc-900/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-zinc-50 [text-shadow:0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_5px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7,0_0_12px_#e4e4e7] dark:[text-shadow:0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_5px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b,0_0_12px_#18181b]"
            href="#cabins"
          >
            See the cabins
          </a>
        </div>
      </template>
    </div>
  </div>
</template>
