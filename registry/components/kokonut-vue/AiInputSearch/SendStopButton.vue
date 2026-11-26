<script setup lang="ts">
import { CornerDownLeft } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { useContentWidth } from './useContentWidth'
import { EASE_OUT, EASE_OUT_CSS } from './utils'

const props = defineProps<{
  running: boolean
  canSubmit: boolean
}>()

const emit = defineEmits<{
  submit: []
  stop: []
}>()

const inner = useTemplateRef<HTMLSpanElement>('inner')
const width = useContentWidth(() => inner.value)
const live = computed(() => props.running || props.canSubmit)
// A worded key rather than an arrow: "Ask" with the return glyph, which
// turns into "Stop" while a run is going. Only the face swaps; the key
// eases to the new width. Phones get the glyph alone.
const face = computed(() => (props.running ? 'stop' : 'ask'))
</script>

<template>
  <motion.button
    :animate="{ width }"
    :aria-label="running ? 'Stop' : 'Ask'"
    :class="cn(
      'h-8 shrink-0 overflow-hidden rounded-full',
      'transition-[background-color,color,box-shadow] duration-150',
      EASE_OUT_CSS,
      'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/40',
      live
        ? 'bg-zinc-900 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-zinc-800 dark:bg-white dark:text-black dark:shadow-none dark:hover:bg-zinc-200'
        : 'bg-black/5 text-black/35 dark:bg-white/10 dark:text-white/35',
    )"
    :disabled="!live"
    :transition="{ duration: 0.2, ease: EASE_OUT }"
    type="button"
    @click="running ? emit('stop') : emit('submit')"
  >
    <span ref="inner" class="flex h-full w-max items-center">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="face"
          :animate="{ opacity: 1, filter: 'blur(0px)' }"
          class="flex h-8 items-center gap-1.5 px-2 text-xs font-medium sm:pr-2 sm:pl-3"
          :exit="{
            opacity: 0,
            filter: 'blur(2px)',
            transition: { duration: 0.08 },
          }"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
          :transition="{ duration: 0.16, ease: EASE_OUT }"
        >
          <template v-if="face === 'stop'">
            <span class="max-sm:hidden">Stop</span>
            <span class="flex size-4 items-center justify-center">
              <span class="size-2 rounded-[2px] bg-current" />
            </span>
          </template>
          <template v-else>
            <span class="max-sm:hidden">Ask</span>
            <CornerDownLeft
              aria-hidden="true"
              class="size-4 sm:size-3.5 sm:opacity-60"
            />
          </template>
        </motion.span>
      </AnimatePresence>
    </span>
  </motion.button>
</template>
