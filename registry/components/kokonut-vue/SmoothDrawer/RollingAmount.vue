<!--
  RollingAmount：金额变化时每个数字按变化方向滑入滑出。
  移植自 Kokonut UI 的 smooth-drawer（https://kokonutui.com/docs/navigation/smooth-drawer，MIT）。
-->
<script setup lang="ts">
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  value: number
  format: string
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const

/** Each digit slides in the direction the total moved. */
const digitVariants = {
  enter: (direction: number) => ({ y: `${direction * 70}%`, opacity: 0 }),
  center: { y: '0%', opacity: 1 },
  exit: (direction: number) => ({ y: `${direction * -70}%`, opacity: 0 }),
}

const fadeVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
}

const reduceMotion = useReducedMotion()
const direction = ref(1)

watch(() => props.value, (next, previous) => {
  direction.value = next >= previous ? 1 : -1
}, { flush: 'sync' })

const chars = computed(() => props.format.split('').map((char, index, all) => ({
  char,
  // Keyed from the right so cents stay put when dollars gain a digit.
  slot: all.length - index,
  digit: char >= '0' && char <= '9',
})))
</script>

<template>
  <span class="relative inline-flex tabular-nums">
    <span class="sr-only">{{ format }}</span>
    <span aria-hidden="true" class="inline-flex">
      <template v-for="item in chars" :key="`${item.digit ? 'd' : 's'}${item.slot}`">
        <span v-if="!item.digit">{{ item.char }}</span>
        <span v-else class="relative inline-flex overflow-hidden">
          <AnimatePresence :custom="direction" :initial="false" mode="popLayout">
            <motion.span
              :key="item.char"
              animate="center"
              class="inline-block"
              :custom="direction"
              exit="exit"
              initial="enter"
              :transition="{ duration: 0.24, ease: EASE_OUT }"
              :variants="reduceMotion ? fadeVariants : digitVariants"
            >
              {{ item.char }}
            </motion.span>
          </AnimatePresence>
        </span>
      </template>
    </span>
  </span>
</template>
