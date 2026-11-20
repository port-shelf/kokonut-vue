<!--
  Split Flap Text: departure-board lettering where each tile flips through its drum only as far as its new letter.
  Ported from Kokonut UI's split-flap-text (https://kokonutui.com/docs/texts/split-flap-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { clean, STAGGER } from './split-flap-text'
import SplitFlapTile from './SplitFlapTile.vue'

export interface SplitFlapTextProps {
  /** Show this text. Leave out to cycle through `words`. */
  text?: string
  /** Lines to cycle through when `text` isn't set. */
  words?: string[]
  /** Time each word stays up, in ms. */
  interval?: number
  /** Tiles always shown, so the board doesn't change width. Defaults to the longest word. */
  length?: number
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
  /** Classes for each tile, to recolor the board. */
  tileClassName?: string
}

const props = withDefaults(defineProps<SplitFlapTextProps>(), {
  text: undefined,
  words: () => ['NOW BOARDING', 'GATE 12', 'ON TIME', 'LAST CALL'],
  interval: 3800,
  length: undefined,
  tileClassName: undefined,
})

const index = ref(0)
const reduceMotion = ref(false)

let disposeMotion: (() => void) | undefined
onMounted(() => {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduceMotion.value = query.matches
  const onChange = (): void => {
    reduceMotion.value = query.matches
  }
  query.addEventListener('change', onChange)
  disposeMotion = () => query.removeEventListener('change', onChange)
})

let disposeCycle: (() => void) | undefined
function cycle(): void {
  disposeCycle?.()
  disposeCycle = undefined
  if (props.text !== undefined || props.words.length < 2) {
    return
  }
  const count = props.words.length
  const id = window.setInterval(() => {
    index.value = (index.value + 1) % count
  }, props.interval)
  disposeCycle = () => window.clearInterval(id)
}
onMounted(cycle)
watch(() => [props.text, props.words.length, props.interval], cycle, { flush: 'post' })

onBeforeUnmount(() => {
  disposeMotion?.()
  disposeCycle?.()
})

const value = computed(() => clean(props.text ?? props.words[index.value] ?? ''))
const size = computed(() =>
  props.length ?? Math.max(
    value.value.length,
    ...(props.text === undefined ? props.words.map(w => w.length) : [0]),
  ))
const chars = computed(() => [...value.value.padEnd(size.value, ' ')])
</script>

<template>
  <span
    :class="cn(
      'inline-flex gap-[0.08em] font-semibold text-3xl tabular-nums leading-none sm:text-5xl',
      props.class,
    )"
  >
    <!-- Only announce text the app sets; a board cycling on its own would
         talk over the reader every few seconds. -->
    <span
      :aria-live="text === undefined ? 'off' : 'polite'"
      class="sr-only"
    >{{ value }}</span>
    <SplitFlapTile
      v-for="(char, i) in chars"
      :key="i"
      :class="tileClassName"
      :delay="i * STAGGER"
      :reduce-motion="reduceMotion"
      :target="char"
    />
  </span>
</template>
