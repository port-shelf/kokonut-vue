<!--
  AI Context Meter: how full the context window is, as a ring in the prompt footer that opens a breakdown by source and compacts when it fills.
  Ported from Kokonut UI's ai-context-meter (https://kokonutui.com/docs/ai/ai-context-meter, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ContextSegment } from '.'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Breakdown from './Breakdown.vue'
import Ring from './Ring.vue'
import { useDemoContext } from './useDemoContext'
import { useTweened } from './useTweened'
import { DEMO_COLORS, EASE_OUT, FALLBACK_COLORS, levelColor } from './utils'

export interface AiContextMeterProps {
  /**
   * What fills the context window, in the order to draw it. When omitted, a
   * demo conversation grows on its own.
   */
  segments?: ContextSegment[]
  /** The model's context window, in tokens. */
  limit?: number
  /** Share of the window at which the conversation compacts, 0 to 1. */
  compactAt?: number
  /** Shows a Compact button in the panel. The demo compacts by itself. */
  onCompact?: () => void
  /** Shown beside the meter, like the footer of a prompt box. */
  model?: string
  defaultOpen?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiContextMeterProps>(), {
  segments: undefined,
  limit: 200_000,
  compactAt: 0.8,
  onCompact: undefined,
  model: 'Claude Opus',
  defaultOpen: false,
})

const rootRef = ref<HTMLElement | null>(null)
const isDemo = computed(() => props.segments === undefined)
const demo = useDemoContext(
  () => isDemo.value,
  () => props.limit,
  () => props.compactAt,
  rootRef,
)
const segments = computed(() => props.segments ?? demo.segments.value)
const colors = computed(() => segments.value.map(
  (segment, index) =>
    segment.color
    ?? (isDemo.value
      ? DEMO_COLORS[segment.id]!
      : FALLBACK_COLORS[
        Math.max(0, FALLBACK_COLORS.length - segments.value.length + index)
      ]!),
))

const used = computed(() => segments.value.reduce((sum, segment) => sum + segment.tokens, 0))
const share = computed(() => used.value / props.limit)
const shownShare = useTweened(() => share.value)
const open = ref(props.defaultOpen)
const panelId = useId()
const triggerRef = ref<HTMLButtonElement | null>(null)

// Closes on Escape or a press outside, like any popover.
let stopListening: (() => void) | undefined
watch(open, (value, _old, onCleanup) => {
  if (!value) {
    return
  }
  const onPointer = (event: PointerEvent): void => {
    if (!rootRef.value?.contains(event.target as Node)) {
      open.value = false
    }
  }
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      // Focus inside the panel would be lost with it; hand it back.
      if (rootRef.value?.contains(document.activeElement)) {
        triggerRef.value?.focus()
      }
      open.value = false
    }
  }
  document.addEventListener('pointerdown', onPointer)
  document.addEventListener('keydown', onKey)
  stopListening = () => {
    document.removeEventListener('pointerdown', onPointer)
    document.removeEventListener('keydown', onKey)
  }
  onCleanup(stopListening)
}, { flush: 'post', immediate: true })
onBeforeUnmount(() => stopListening?.())

const handleCompact = computed(() => (isDemo.value ? demo.compact : props.onCompact))
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div v-bind="$attrs" ref="rootRef" :class="cn('w-full max-w-sm', props.class)">
      <div class="relative flex h-11 items-center justify-between rounded-full bg-black/5 pr-1.5 pl-4 dark:bg-white/5">
        <span class="text-xs text-zinc-600 dark:text-zinc-300">
          {{ model }}
        </span>
        <button
          ref="triggerRef"
          :aria-controls="panelId"
          :aria-expanded="open"
          :aria-label="`Context ${Math.round(share * 100)}% full. Show breakdown`"
          :class="cn(
            'flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs outline-hidden transition-colors duration-150 hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:hover:bg-white/10',
            open && 'bg-black/5 dark:bg-white/10',
            levelColor(share, compactAt),
          )"
          type="button"
          @click="open = !open"
        >
          <Ring :share="shownShare" />
          <span class="font-medium tabular-nums">
            {{ Math.round(shownShare * 100) }}%
          </span>
        </button>
        <!-- After the trigger in the DOM, so Tab moves from it into the
             panel, which still opens above. -->
        <AnimatePresence>
          <motion.div
            v-if="open"
            :id="panelId"
            :animate="{ opacity: 1, scale: 1, y: 0 }"
            class="absolute right-0 bottom-full z-10 mb-2 origin-bottom-right rounded-2xl bg-white shadow-[0_8px_24px_-8px_rgb(0_0_0/0.18)] ring-1 ring-black/10 dark:bg-zinc-900 dark:ring-white/10"
            :exit="{
              opacity: 0,
              scale: 0.97,
              y: 4,
              transition: { duration: 0.12, ease: EASE_OUT },
            }"
            :initial="{ opacity: 0, scale: 0.97, y: 4 }"
            :transition="{ duration: 0.16, ease: EASE_OUT }"
          >
            <Breakdown
              :colors="colors"
              :compact-at="compactAt"
              :limit="limit"
              :on-compact="handleCompact"
              :segments="segments"
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  </MotionConfig>
</template>
