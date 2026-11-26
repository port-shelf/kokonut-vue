<script setup lang="ts">
import type { PlacedStep } from './utils'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { clamp01, TOOL_DITHER, TOOL_NAME, TOOL_STYLE } from './utils'

const props = defineProps<{
  /** The step this bar draws. */
  step: PlacedStep
  /** Seconds into the run. */
  now: number
  /** CSS left offset of the bar in its lane. */
  left: string
  /** CSS width of the bar in its lane. */
  width: string
}>()

const emit = defineEmits<{
  /** The pointer or keyboard focus entered (`true`) or left (`false`) the bar. */
  hoverChange: [on: boolean]
  /** The bar was clicked: show its lane's transcript. */
  select: []
}>()

const progress = computed(() => clamp01((props.now - props.step.start) / (props.step.end - props.step.start)))
</script>

<template>
  <button
    v-if="progress > 0"
    :aria-label="`${TOOL_NAME[step.tool]}: ${step.label}`"
    class="absolute top-1/2 h-4 -translate-y-1/2 rounded-[4px] px-px outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-white/40"
    :style="{ left, width }"
    type="button"
    @blur="emit('hoverChange', false)"
    @click="emit('select')"
    @focus="emit('hoverChange', true)"
    @pointerenter="emit('hoverChange', true)"
    @pointerleave="emit('hoverChange', false)"
  >
    <!-- A clip, not a width, keeps the fill off layout and its corners round. -->
    <span
      :class="cn('block h-full rounded-[3px]', TOOL_STYLE[step.tool])"
      :style="{
        ...TOOL_DITHER[step.tool],
        clipPath: `inset(0 ${(1 - progress) * 100}% 0 0 round 3px)`,
      }"
    />
  </button>
</template>
