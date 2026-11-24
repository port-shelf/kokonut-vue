<!--
  Caustics Background: a hero on the floor of a pool (WebGL2 water caustics).
  Ported from Kokonut UI's caustics-background (https://kokonutui.com/docs/backgrounds/caustics-background, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createCausticsBackground } from './causticsBackground'

export interface CausticsBackgroundProps {
  /** The headline. It floats on the water and casts a shadow on the floor. */
  title?: string
  /** Set false for water you can't touch. */
  interactive?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<CausticsBackgroundProps>(), {
  title: 'Swim before work.',
  interactive: true,
})

defineSlots<{
  /**
   * Content under the headline. Give an element `data-shadow="box"` and it
   * casts a shadow too. Provide an empty slot for a bare background.
   */
  default?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
const waterRef = useTemplateRef<HTMLSpanElement>('water')
const lightRef = useTemplateRef<HTMLSpanElement>('light')

const words = computed(() => props.title.split(' '))

let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const canvas = canvasRef.value
  const water = waterRef.value
  const light = lightRef.value
  if (!(root && canvas && water && light)) {
    return
  }
  return createCausticsBackground(root, canvas, water, light, {
    interactive: props.interactive,
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when `interactive` changes.
watch(() => props.interactive, () => {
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
      'relative min-h-[560px] w-full touch-pan-y overflow-hidden bg-[#cde5e4] text-zinc-900 dark:bg-[#06201f] dark:text-zinc-50',
      props.class,
    )"
  >
    <!-- Theme colors for the shader: the pool floor and its light. -->
    <span ref="water" class="hidden text-[#cde5e4] dark:text-[#06201f]" />
    <span ref="light" class="hidden text-white dark:text-[#3ea89d]" />
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-700 ease-out"
      />
    </div>
    <div class="relative flex min-h-[560px] flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <h2 class="max-w-3xl text-balance font-semibold text-5xl tracking-[-0.045em] sm:text-7xl dark:[text-shadow:0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f]">
        <span v-for="(word, i) in words" :key="`${word}-${i}`"><span data-shadow="text">{{ word }}</span>{{ i < words.length - 1 ? ' ' : null }}</span>
      </h2>
      <slot v-if="$slots.default" />
      <template v-else>
        <p class="max-w-md text-balance text-base text-zinc-600 leading-relaxed dark:text-zinc-300 dark:[text-shadow:0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f]">
          Book a lane at any of 40 city pools. Lanes open at 6am, and the first
          swim is on us.
        </p>
        <div class="flex items-center gap-2">
          <a
            class="inline-flex h-10 items-center rounded-full bg-zinc-900 px-5 font-medium text-sm text-white transition-colors duration-150 hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            data-shadow="box"
            href="#book"
          >
            Book a lane
          </a>
          <a
            class="inline-flex h-10 items-center rounded-full px-4 font-medium text-sm text-zinc-700 transition-colors duration-150 hover:bg-zinc-900/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-zinc-50 dark:[text-shadow:0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_5px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f,0_0_12px_#06201f]"
            href="#pools"
          >
            Find a pool
          </a>
        </div>
      </template>
    </div>
  </div>
</template>
