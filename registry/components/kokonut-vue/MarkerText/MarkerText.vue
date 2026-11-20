<!--
  MarkerText: draws hand-made marks (see Mark) over the phrases inside it, in reading order.
  Ported from Kokonut UI's marker-text (https://kokonutui.com/docs/texts/marker-text, MIT).
-->
<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import type { Entry, MarkerRegistry, Stroke } from './marker-text'
import { computed, onBeforeUnmount, onMounted, provide, ref, shallowRef, useId, useTemplateRef, watch, watchEffect } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { MARKER_KEY, measureStrokes } from './marker-text'
import MarkerLayer from './MarkerLayer.vue'

export interface MarkerTextProps {
  /**
   * Controlled. `true` draws the marks, `false` hides them. Leave it out and
   * they draw once, the first time the text is mostly on screen.
   */
  show?: boolean
  /** Milliseconds between one mark finishing and the next one starting. */
  gap?: number
  /** The element or component to render as the root. */
  as?: string | Component
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<MarkerTextProps>(), {
  show: undefined,
  gap: 140,
  as: 'div',
  class: undefined,
})

const emit = defineEmits<{
  /** Called after the last mark lands. */
  (e: 'drawn'): void
}>()

defineSlots<{
  /** The text, with `Mark` around the phrases to mark. */
  default?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLElement | { $el: HTMLElement }>('root')
const entries = new Map<string, Entry>()
const strokes = shallowRef<Stroke[]>([])
const seen = ref(false)
// `armed` turns the transitions on. Hiding is instant, drawing is not.
const armed = ref(false)
const reduced = ref(false)
const maskId = useId().replace(/:/g, '')

const visible = computed(() => props.show ?? seen.value)

function rootEl(): HTMLElement | null {
  const root = rootRef.value
  if (!root) {
    return null
  }
  return '$el' in root ? root.$el : root
}

function measure(): void {
  const root = rootEl()
  if (!root) {
    return
  }
  strokes.value = measureStrokes(root, entries.values(), props.gap)
}

const registry: MarkerRegistry = {
  add: (id, entry) => {
    entries.set(id, entry)
    measure()
    return () => {
      entries.delete(id)
      measure()
    }
  },
}
provide(MARKER_KEY, registry)

let teardown: (() => void) | undefined
onMounted(() => {
  const root = rootEl()
  if (!root) {
    return
  }
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduced.value = query.matches
  let disposed = false
  const resize = new ResizeObserver(() => measure())
  resize.observe(root)
  // Web fonts can swap in after the first measure and move every line.
  document.fonts?.ready.then(() => {
    if (!disposed) {
      measure()
    }
  })
  const view = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        seen.value = true
        view.disconnect()
      }
    },
    { threshold: 0.6 },
  )
  view.observe(root)
  teardown = () => {
    disposed = true
    resize.disconnect()
    view.disconnect()
  }

  // Arm one frame after the hidden state has painted, so going from hidden
  // to shown always runs the transition, even on a replay.
  watchEffect((onCleanup) => {
    armed.value = false
    if (!visible.value)
      return
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => armed.value = true)
    })
    onCleanup(() => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    })
  }, { flush: 'post' })

  // Reports once per draw. Re-measuring mid-draw (a resize) doesn't restart
  // the clock.
  const hasStrokes = computed(() => strokes.value.length > 0)
  watch([armed, hasStrokes, reduced], ([isArmed, has, isReduced], _old, onCleanup) => {
    if (!(isArmed && has)) {
      return
    }
    const total = strokes.value.reduce((end, s) => Math.max(end, s.delay + s.duration), 0)
    const timer = window.setTimeout(emit, isReduced ? 0 : total, 'drawn')
    onCleanup(() => window.clearTimeout(timer))
  }, { flush: 'post', immediate: true })
})
onBeforeUnmount(() => {
  teardown?.()
  teardown = undefined
})
</script>

<template>
  <component :is="as" ref="root" :class="cn('relative isolate', props.class)">
    <MarkerLayer :armed="armed" :mask-id="maskId" :reduced="reduced" :strokes="strokes" under />
    <slot />
    <MarkerLayer :armed="armed" :mask-id="maskId" :reduced="reduced" :strokes="strokes" :under="false" />
  </component>
</template>
