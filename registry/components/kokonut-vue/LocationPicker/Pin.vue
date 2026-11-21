<!-- The fixed pin and its shadow. Ported from the Pin function in Kokonut UI's location-picker. -->
<script setup lang="ts">
import { motion } from 'motion-v'

defineProps<{
  /** Whether the pin is lifted off its shadow. */
  lifted: boolean
  /** Transition used for the lift and the drop. */
  spring: object
}>()
</script>

<template>
  <div class="pointer-events-none absolute top-1/2 left-1/2">
    <!-- The shadow stays on the street while the pin lifts away from it. -->
    <motion.span
      :animate="{
        opacity: lifted ? 0.18 : 0.38,
        scaleX: lifted ? 0.6 : 1,
      }"
      class="absolute -top-[3px] -left-[8px] block h-[6px] w-4 rounded-[50%] bg-black blur-[1px]"
      :initial="false"
      :transition="spring"
    />
    <motion.div
      :animate="{ y: lifted ? -14 : 0 }"
      class="absolute bottom-0 left-0 -translate-x-1/2"
      :initial="false"
      :transition="spring"
    >
      <svg
        aria-hidden="true"
        class="block drop-shadow-[0_2px_3px_rgb(0_0_0/0.25)]"
        height="38"
        viewBox="0 0 28 38"
        width="28"
      >
        <path
          class="fill-zinc-900 dark:fill-zinc-50"
          d="M14 37 L8.5 23.5 A12.5 12.5 0 1 1 19.5 23.5 Z"
        />
        <circle
          class="fill-white dark:fill-zinc-900"
          cx="14"
          cy="13"
          r="4.5"
        />
      </svg>
    </motion.div>
  </div>
</template>
