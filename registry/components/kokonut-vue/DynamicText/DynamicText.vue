<!--
  Dynamic Text: morphing text where letters are physical objects, with decode and cycle modes.
  Ported from Kokonut UI's dynamic-text (https://kokonutui.com/docs/texts/dynamic-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { DynamicTextMode, Greeting } from './dynamic-text'
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import DecodeLayer from './DecodeLayer.vue'
import { DEFAULT_INTERVAL, DEFAULT_WORDS } from './defaults'
import { holdFor, toGreeting, useReducedMotionRef, useRunning } from './dynamic-text'
import MorphLayer from './MorphLayer.vue'

export interface DynamicTextProps {
  /**
   * `morph`: letters travel, fall and land. `decode`: monospace cells scramble
   * and lock left to right. `cycle`: morphs through `words` with a greeting
   * rhythm (a long first word, faster middle words, a hold on the last).
   */
  mode?: DynamicTextMode
  /** The string to show. Change it to animate. When set, `words` is ignored. */
  text?: string
  /** Words to rotate through when `text` is not set. */
  words?: (string | Greeting)[]
  /**
   * Milliseconds each word holds. In `cycle` mode this is the first word's
   * hold; the middle words speed up from there.
   */
  interval?: number
  /** Start over after the last word. Defaults to true, except in `cycle`. */
  loop?: boolean
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<DynamicTextProps>(), {
  mode: 'morph',
  text: undefined,
  words: undefined,
  interval: undefined,
  loop: undefined,
})

const emit = defineEmits<{
  /** Called once the last word is shown. Never emitted when looping. */
  complete: []
}>()

const list = computed(() => (props.words ?? DEFAULT_WORDS[props.mode]).map(toGreeting))
const count = computed(() => list.value.length)
const hold = computed(() => props.interval ?? DEFAULT_INTERVAL[props.mode])
const repeat = computed(() => props.loop ?? props.mode !== 'cycle')
const controlled = computed(() => props.text !== undefined)
const rootRef = useTemplateRef<HTMLSpanElement>('root')
const reducedRef = useReducedMotionRef()
const running = useRunning(rootRef)
// Counts every advance; the shown word is derived from it.
const step = shallowRef(0)
const index = computed(() => repeat.value ? step.value % Math.max(count.value, 1) : Math.min(step.value, count.value - 1))
const isLast = computed(() => index.value === count.value - 1)
const isDone = computed(() => !(controlled.value || repeat.value) && isLast.value)

watch(
  [controlled, isDone, running, count, () => props.mode, index, hold],
  (_values, _old, onCleanup) => {
    if (controlled.value || isDone.value || !running.value || count.value < 2) {
      return
    }
    const id = setTimeout(
      () => {
        step.value += 1
      },
      holdFor(props.mode, index.value, count.value, hold.value),
    )
    onCleanup(() => clearTimeout(id))
  },
  { flush: 'post' },
)

onMounted(() => {
  if (isDone.value) {
    emit('complete')
  }
})
watch(isDone, (done) => {
  if (done) {
    emit('complete')
  }
}, { flush: 'post' })

// The sr-only span only announces text the app sets (`aria-live` is `off`
// otherwise); words rotating on their own would talk over the reader every
// couple of seconds.
const current = computed<Greeting>(() =>
  controlled.value ? { text: props.text ?? '' } : (list.value[index.value] ?? { text: '' }),
)
</script>

<template>
  <span
    ref="root"
    :class="cn(
      'inline-block whitespace-pre tabular-nums [--dynamic-text-accent:var(--color-emerald-600)] dark:[--dynamic-text-accent:var(--color-emerald-400)]',
      props.class,
    )"
    :lang="current.lang"
  ><span :aria-live="controlled ? 'polite' : 'off'" class="sr-only">{{ current.text }}</span><DecodeLayer
    v-if="mode === 'decode'"
    :reduced-ref="reducedRef"
    :running="running"
    :text="current.text"
  /><MorphLayer v-else :reduced-ref="reducedRef" :text="current.text" /></span>
</template>
