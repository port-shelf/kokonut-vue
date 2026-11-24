<!--
  Drape Background: a pleated curtain in a breeze that you can push and pull.
  Ported from Kokonut UI's drape-background (https://kokonutui.com/docs/backgrounds/drape-background, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createDrapeBackground } from './drapeBackground'

export interface DrapeBackgroundProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Strength of the breeze. 0 lets the curtain hang still. */
  wind?: number
  /** Depth of the pleats along the top, in px. */
  pleat?: number
  /** Push the fabric with the cursor and grab it to drag it around. */
  interactive?: boolean
}

const props = withDefaults(defineProps<DrapeBackgroundProps>(), {
  wind: 1,
  pleat: 34,
  interactive: true,
})

defineSlots<{
  /** Content shown over the curtain. Provide an empty slot for a bare background. */
  default?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
const litRef = useTemplateRef<HTMLSpanElement>('lit')
const shadeRef = useTemplateRef<HTMLSpanElement>('shade')

let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const canvas = canvasRef.value
  const lit = litRef.value
  const shade = shadeRef.value
  if (!(root && canvas && lit && shade)) {
    return
  }
  return createDrapeBackground(root, canvas, lit, shade, {
    wind: props.wind,
    pleat: props.pleat,
    interactive: props.interactive,
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.wind, props.pleat, props.interactive], () => {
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
      'relative flex min-h-[560px] w-full touch-pan-y items-center justify-center overflow-hidden bg-zinc-100 text-zinc-900 data-[grabbing]:cursor-grabbing dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <!-- Theme colors for the shader: the lit face and the deepest fold. -->
    <span ref="lit" class="hidden text-white dark:text-zinc-800" />
    <span ref="shade" class="hidden text-zinc-300 dark:text-black" />
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-700 ease-out"
      />
    </div>
    <slot v-if="$slots.default" />
    <div
      v-else
      class="pointer-events-none relative flex max-w-xl flex-col items-center gap-4 px-6 text-center"
    >
      <h2 class="font-semibold text-4xl tracking-tight sm:text-5xl">
        Behind the curtain
      </h2>
      <p class="max-w-sm text-base text-zinc-600 dark:text-zinc-400">
        A pleated curtain in a light breeze. Sweep the cursor through it, or
        grab a fold and pull.
      </p>
    </div>
  </div>
</template>
