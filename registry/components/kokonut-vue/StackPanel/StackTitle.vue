<!--
  The header title of Stack Panel. Pushed in from a row, it flies from that row's label up into the header; otherwise it slides a little and fades.
  Ported from Kokonut UI's stack-panel (https://kokonutui.com/docs/navigation/stack-panel, MIT).
-->
<script setup lang="ts">
import type { Origin } from './stack'
import { motion, useAnimate, useReducedMotion } from 'motion-v'
import { onMounted, watch } from 'vue'
import { EASE_OUT, PUSH } from './stack'

const props = defineProps<{
  /** The page title. */
  text: string
  /** The row label the title flies from, or null to slide in instead. */
  origin: Origin | null
  /** 1 when pushing, -1 when going back; sets which way the title slides. */
  direction: 1 | -1
  /** The panel element the origin is measured against. */
  panel: HTMLElement | null
}>()

const [scope, run] = useAnimate<HTMLSpanElement>()
const reduced = useReducedMotion()

// useAnimate's scope accepts the component instance and unwraps its element.
function setScope(node: unknown): void {
  scope.value = node as HTMLSpanElement
}

function play(): void {
  const el = scope.value as HTMLElement | null
  const panel = props.panel
  if (!(el && panel)) {
    return
  }
  const { origin, direction } = props
  if (!origin || reduced.value) {
    run(
      el,
      { opacity: [0, 1], x: [direction * 24, 0] },
      { duration: reduced.value ? 0 : 0.28, ease: EASE_OUT },
    )
    return
  }
  const box = panel.getBoundingClientRect()
  const own = el.getBoundingClientRect()
  const fontSize = Number.parseFloat(getComputedStyle(el).fontSize)
  const scale = origin.fontSize / fontSize
  const dx = origin.left - (own.left - box.left)
  const dy
    = origin.top + origin.height / 2 - (own.top - box.top + own.height / 2)
  // Placed at the row before the first frame, so it never flashes in the
  // header first.
  el.style.transform = `translateX(${dx}px) translateY(${dy}px) scale(${scale})`
  run(
    el,
    { x: [dx, 0], y: [dy, 0], scale: [scale, 1], opacity: [1, 1] },
    PUSH,
  )
}

// React's layout effect: on mount, and again whenever one of these changes.
onMounted(play)
watch(
  [() => props.origin, () => props.direction, () => props.panel, reduced],
  play,
  { flush: 'post' },
)
</script>

<template>
  <motion.span
    :ref="setScope"
    class="absolute inset-x-0 top-1/2 mx-auto w-fit max-w-[55%] -translate-y-1/2 truncate font-semibold text-[15px] text-zinc-900 dark:text-zinc-100"
    :exit="{
      opacity: 0,
      x: direction * -40,
      transition: { duration: 0.18, ease: EASE_OUT },
    }"
    :style="{ transformOrigin: 'left center' }"
  >
    {{ text }}
  </motion.span>
</template>
