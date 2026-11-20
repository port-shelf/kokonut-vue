<!--
  Morph layer of Dynamic Text: letters are physical objects that travel, fall, drop in and roll.
  Ported from Kokonut UI's dynamic-text (https://kokonutui.com/docs/texts/dynamic-text, MIT).
-->
<script setup lang="ts">
import type { GlyphView, ReducedMotionRef } from './dynamic-text'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { measureTokens, MorphEngine, splitGraphemes } from './dynamic-text'

const props = defineProps<{
  /** The string to show. */
  text: string
  /** Holder that says whether reduced motion is on. */
  reducedRef: ReducedMotionRef
}>()

const chars = computed(() => splitGraphemes(props.text))
const rootRef = useTemplateRef<HTMLSpanElement>('root')
const measureRef = useTemplateRef<HTMLSpanElement>('measure')
const engine = new MorphEngine()
// Server and first client render lay the text out in flow; after mount the
// glyphs switch to absolutely positioned, physics-driven spans.
const live = shallowRef(false)
const views = shallowRef<GlyphView[]>([])

onMounted(() => {
  engine.root = rootRef.value
  engine.onChange = () => {
    views.value = engine.views()
  }
  live.value = true
})
onBeforeUnmount(() => engine.stop())

watch([live, () => props.text], () => {
  const root = rootRef.value
  const measure = measureRef.value
  if (!(live.value && root && measure)) {
    return
  }
  engine.em = Number.parseFloat(getComputedStyle(root).fontSize) || 16
  engine.reduced = props.reducedRef.current
  const { tokens, width } = measureTokens(measure, props.text)
  engine.update(tokens, width)
  views.value = engine.views()
  engine.kick()
}, { flush: 'post' })

// Fonts loading or the font size changing move the letters: re-place them.
watch([live, () => props.text], (_values, _old, onCleanup) => {
  const root = rootRef.value
  const measure = measureRef.value
  if (!(live.value && root && measure)) {
    return
  }
  const text = props.text
  const observer = new ResizeObserver(() => {
    engine.em = Number.parseFloat(getComputedStyle(root).fontSize) || 16
    const { tokens, width } = measureTokens(measure, text)
    engine.place(tokens, width)
  })
  observer.observe(measure)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <span ref="root" class="relative inline-block align-baseline"><span
    ref="measure"
    aria-hidden="true"
    class="pointer-events-none invisible absolute top-0 left-0"
  ><span v-for="(char, i) in chars" :key="i">{{ char }}</span></span><template v-if="live"><span aria-hidden="true" class="inline-block w-0">&#8203;</span><span
    v-for="view in views"
    :key="view.id"
    :ref="engine.refFor(view.id)"
    aria-hidden="true"
    class="absolute top-0 left-0 origin-[50%_80%]"
  >{{ view.char }}</span></template><span v-else aria-hidden="true"><span v-for="(char, i) in chars" :key="i">{{ char }}</span></span></span>
</template>
