<!--
  AI Text Loading: AI thinking text with a soft wave through the letters and words that swap letter by letter.
  Ported from Kokonut UI's ai-text-loading (https://kokonutui.com/docs/ai/ai-text-loading, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onMounted, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

export interface AiTextLoadingProps {
  /** The words to cycle through, in order. */
  texts?: string[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Milliseconds each word stays before the next one swaps in. */
  interval?: number
  /** Stable status for screen readers; the cycling words are hidden from them. */
  label?: string
  /** Show the seconds spent so far next to the words. */
  showElapsed?: boolean
}

const props = withDefaults(defineProps<AiTextLoadingProps>(), {
  texts: () => [
    'Thinking...',
    'Processing...',
    'Analyzing...',
    'Computing...',
    'Almost...',
  ],
  class: undefined,
  interval: 1500,
  label: 'Loading',
  showElapsed: false,
})

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
// Delay between neighbouring letters in the wave, in seconds.
const WAVE_STEP = 0.07

const wordVariants = {
  enter: {},
  shown: { transition: { staggerChildren: 0.018 } },
  exit: {
    opacity: 0,
    y: -6,
    filter: 'blur(3px)',
    transition: { duration: 0.15, ease: EASE_OUT },
  },
}

const letterVariants = {
  enter: { opacity: 0, y: 8, filter: 'blur(4px)' },
  shown: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.28, ease: EASE_OUT },
  },
}

const currentTextIndex = ref(0)
const seconds = ref(0)
const mounted = ref(false)
// Clamped, so a shorter (or empty) `texts` never reads past the end.
const textIndex = computed(() =>
  props.texts.length > 0 ? currentTextIndex.value % props.texts.length : 0,
)
const text = computed(() => props.texts[textIndex.value] ?? '')
const chars = computed(() => Array.from(text.value))

onMounted(() => {
  mounted.value = true
})

watch(
  () => [mounted.value, props.interval, props.texts.length] as const,
  ([isMounted, interval, count], _old, onCleanup) => {
    if (!isMounted || count < 2) {
      return
    }
    const timer = setInterval(() => {
      currentTextIndex.value = (currentTextIndex.value + 1) % count
    }, interval)
    onCleanup(() => clearInterval(timer))
  },
  { immediate: true },
)

watch(
  () => [mounted.value, props.showElapsed] as const,
  ([isMounted, show], _old, onCleanup) => {
    if (!isMounted || !show) {
      return
    }
    // Counts from zero each time it's turned on, not from the last run.
    seconds.value = 0
    const startedAt = Date.now()
    const timer = setInterval(() => {
      seconds.value = Math.floor((Date.now() - startedAt) / 1000)
    }, 500)
    onCleanup(() => clearInterval(timer))
  },
  { immediate: true },
)
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
  <output
    aria-live="polite"
    :class="cn(
      'flex items-baseline justify-center gap-3 font-bold text-3xl text-neutral-950 dark:text-white',
      props.class,
    )"
  >
    <span class="sr-only">{{ label }}</span>
    <!-- With reduced motion the words swap with a fade only, and the
         letters hold still instead of waving. -->
    <MotionConfig reduced-motion="user">
      <span aria-hidden="true" class="relative flex justify-center">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="textIndex"
            animate="shown"
            class="flex min-w-max justify-center whitespace-pre"
            exit="exit"
            initial="enter"
            :variants="wordVariants"
          >
            <motion.span
              v-for="(char, i) in chars"
              :key="i"
              class="inline-block"
              :variants="letterVariants"
            >
              <!-- A soft brightness wave runs through the letters, left
                   to right, in place of a gradient shimmer. CSS keeps the
                   endless loop off the main thread. -->
              <span
                class="kokonut-ai-wave inline-block"
                :style="{ animationDelay: `${i * WAVE_STEP}s` }"
              >{{ char }}</span>
            </motion.span>
          </motion.span>
        </AnimatePresence>
      </span>
    </MotionConfig>
    <span
      v-if="showElapsed"
      aria-hidden="true"
      class="font-medium text-base text-neutral-500 tabular-nums dark:text-neutral-400"
    >{{ `${seconds}s` }}</span>
  </output>
</template>

<style>
@keyframes kokonut-ai-wave { 50% { opacity: 0.3; } }
.kokonut-ai-wave { animation: kokonut-ai-wave 1.6s ease-in-out infinite both; }
@media (prefers-reduced-motion: reduce) { .kokonut-ai-wave { animation: none; } }
</style>
