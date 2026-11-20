<!--
  Decode layer of Dynamic Text: monospace cells scramble and lock left to right.
  Ported from Kokonut UI's dynamic-text (https://kokonutui.com/docs/texts/dynamic-text, MIT).
-->
<script setup lang="ts">
import type { DecodeCell, ReducedMotionRef } from './dynamic-text'
import { computed, useTemplateRef, watch } from 'vue'
import { isBlank, splitGraphemes, stepCell, writeCell } from './dynamic-text'

const props = defineProps<{
  /** The string to show. */
  text: string
  /** Whether the text is on screen and the tab is visible. */
  running: boolean
  /** Holder that says whether reduced motion is on. */
  reducedRef: ReducedMotionRef
}>()

const chars = computed(() => splitGraphemes(props.text))
const hostRef = useTemplateRef<HTMLSpanElement>('host')
/** What the cells settled on last time, so only changed cells scramble. */
let shown: string[] | null = null

watch([() => props.text, () => props.running], (_values, _old, onCleanup) => {
  const host = hostRef.value
  if (!(host && props.running)) {
    return
  }
  const next = splitGraphemes(props.text)
  const previous = shown
  shown = next
  const els = Array.from(host.children) as HTMLElement[]
  // A previous run may have left scrambled glyphs behind: reset to the text.
  els.forEach((el, i) => {
    writeCell(el, next[i] ?? '')
    el.removeAttribute('data-scramble')
    el.removeAttribute('data-flash')
  })
  const changed = next
    .map((char, i) => ({ char, i }))
    .filter(({ char, i }) => !isBlank(char) && previous?.[i] !== char)
  if (changed.length === 0) {
    return
  }
  if (props.reducedRef.current) {
    host.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 160,
      easing: 'ease-out',
    })
    return
  }
  const stagger = Math.min(0.05, 0.75 / changed.length)
  const cells: DecodeCell[] = []
  changed.forEach(({ char, i }, rank) => {
    const el = els[i]
    if (el) {
      el.setAttribute('data-scramble', '')
      cells.push({
        el,
        char,
        lockAt: 0.15 + rank * stagger,
        swapAt: 0,
        state: 'scramble',
      })
    }
  })
  // One rAF writes every cell: no Vue render per tick, no layout shift.
  let raf = 0
  let start = 0
  const tick = (now: number): void => {
    start ||= now
    const t = (now - start) / 1000
    for (const cell of cells) {
      stepCell(cell, t)
    }
    raf = cells.every(c => c.state === 'done')
      ? 0
      : requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  onCleanup(() => {
    cancelAnimationFrame(raf)
    for (const cell of cells) {
      writeCell(cell.el, cell.char)
      cell.el.removeAttribute('data-scramble')
      cell.el.removeAttribute('data-flash')
    }
  })
}, { flush: 'post' })
</script>

<template>
  <span ref="host" aria-hidden="true" class="font-mono"><span
    v-for="(char, i) in chars"
    :key="i"
    class="inline-block w-[1ch] text-center data-flash:text-(--dynamic-text-accent) data-scramble:opacity-45"
  >{{ char }}</span></span>
</template>
