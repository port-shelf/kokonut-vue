<!-- One copy of the drum (internal to WheelPicker). Ported from Kokonut UI's wheel-picker (https://kokonutui.com/docs/inputs/wheel-picker, MIT). -->
<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { WheelOption } from './wheel'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { ITEM_ANGLE, ITEM_HEIGHT, RADIUS } from './wheel'

const props = withDefaults(defineProps<{
  /** The shared drum transform. */
  drum: MotionValue<string>
  /** Virtual row indexes to render. */
  rows: number[]
  /** Looks up the option for a virtual row index. */
  optionAt: (index: number) => WheelOption
  /** Classes applied to every row. */
  rowClassName: string
  /** Clip the copy to the selection band. */
  clip?: boolean
}>(), {
  clip: false,
})

const clipPath = computed(() => props.clip
  ? `inset(calc(50% - ${ITEM_HEIGHT / 2}px) 0 calc(50% - ${ITEM_HEIGHT / 2}px) 0)`
  : undefined)
</script>

<template>
  <div
    aria-hidden="true"
    class="pointer-events-none absolute inset-0"
    :style="{ perspective: '1000px', clipPath }"
  >
    <motion.div
      class="absolute inset-x-0 top-1/2"
      :style="{ transform: drum, transformStyle: 'preserve-3d' }"
    >
      <div
        v-for="index in rows"
        :key="index"
        :class="cn(
          'absolute inset-x-0 flex items-center justify-center text-xl tabular-nums [backface-visibility:hidden]',
          rowClassName,
        )"
        :style="{
          top: `${-ITEM_HEIGHT / 2}px`,
          height: `${ITEM_HEIGHT}px`,
          transform: `rotateX(${-index * ITEM_ANGLE}deg) translateZ(${RADIUS}px)`,
        }"
      >
        {{ optionAt(index).label }}
      </div>
    </motion.div>
  </div>
</template>
