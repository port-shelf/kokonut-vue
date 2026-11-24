<!--
  Flow Field: wind. Streamlines that part around the cursor, swirl in its wake and scatter on click.
  Ported from Kokonut UI's flow-field (https://kokonutui.com/docs/backgrounds/flow-field, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { createFlowField } from './flowField'

export interface FlowFieldProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Multiplies the number of particles (about 700 at 1). */
  density?: number
  /** How fast the wind blows. 0 holds a still frame. */
  speed?: number
  /** The cursor parts the streams and stirs a wake; a click sends a gust. */
  interactive?: boolean
}

const props = withDefaults(defineProps<FlowFieldProps>(), {
  density: 1,
  speed: 1,
  interactive: true,
})

defineSlots<{
  /** Content drawn over the wind, such as a hero's heading. */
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
  return createFlowField(root, canvas, {
    density: props.density,
    speed: props.speed,
    interactive: props.interactive,
  })
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.density, props.speed, props.interactive], () => {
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
      'pointer-events-none absolute inset-0 overflow-hidden',
      props.class,
    )"
  >
    <div aria-hidden="true" class="absolute inset-0">
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-700 ease-out"
      />
    </div>
    <div v-if="$slots.default" class="pointer-events-auto relative h-full w-full">
      <slot />
    </div>
  </div>
</template>
