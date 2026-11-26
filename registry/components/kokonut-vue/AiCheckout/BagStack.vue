<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import Bag from './Bag.vue'

const props = defineProps<{
  /** How many are ordered. Shows one bag per unit, up to three. */
  count: number
}>()

const behind = computed(() => Math.min(Math.max(props.count, 1), 3) - 1)
const depths = computed(() => Array.from({ length: behind.value }, (_, i) => behind.value - i))
</script>

<template>
  <!-- One bag per unit, up to three: the stack follows the stepper. -->
  <span aria-hidden="true" class="relative h-11 w-12 shrink-0">
    <AnimatePresence :initial="false">
      <motion.span
        v-for="depth in depths"
        :key="depth"
        :animate="{ x: depth * 7, y: -depth, opacity: 1 }"
        class="absolute bottom-0 left-0 brightness-[0.82]"
        :exit="{ x: 0, y: 0, opacity: 0 }"
        :initial="{ x: 0, y: 0, opacity: 0 }"
        :transition="{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }"
      >
        <Bag class="h-[42px] w-[34px]" />
      </motion.span>
    </AnimatePresence>
    <span class="absolute bottom-0 left-0 drop-shadow-[1px_0_0_rgb(0_0_0/0.12)]">
      <Bag class="h-[42px] w-[34px]" />
    </span>
  </span>
</template>
