<!--
  One tile of the board, used by Split Flap Text.
  Ported from Kokonut UI's split-flap-text (https://kokonutui.com/docs/texts/split-flap-text, MIT).
-->
<script setup lang="ts">
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { Flip } from './split-flap-text'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { CHARSET, FLIP } from './split-flap-text'
import SplitFlapHalf from './SplitFlapHalf.vue'

const props = defineProps<{
  /** The character this tile should end up showing. */
  target: string
  /** Wait before this tile starts flipping, in ms. */
  delay: number
  /** Jump straight to the target, without flipping. */
  reduceMotion: boolean
  /** Classes merged onto the tile, after its defaults. */
  class?: HTMLAttributes['class']
}>()

const shown = ref(props.target)
const flip = ref<Flip | null>(null)
let shownNow = props.target
const topRef = useTemplateRef<ComponentPublicInstance>('top')
const bottomRef = useTemplateRef<ComponentPublicInstance>('bottom')
const shadeRef = useTemplateRef<HTMLSpanElement>('shade')

let cleanup: (() => void) | undefined
function run(): void {
  cleanup?.()
  cleanup = undefined
  const { target, delay, reduceMotion } = props
  if (reduceMotion) {
    shownNow = target
    shown.value = target
    return
  }
  let timer: ReturnType<typeof setTimeout>
  let id = 0
  // Step through the drum one flap at a time until the target is up.
  const step = (): void => {
    const from = shownNow
    if (from === target) {
      flip.value = null
      return
    }
    const to = CHARSET[(CHARSET.indexOf(from) + 1) % CHARSET.length]
    id += 1
    flip.value = { id, from, to }
    timer = setTimeout(() => {
      shownNow = to
      shown.value = to
      step()
    }, FLIP)
  }
  timer = setTimeout(step, delay)
  cleanup = () => clearTimeout(timer)
}
onMounted(run)
watch(() => [props.target, props.delay, props.reduceMotion], run, { flush: 'post' })
onBeforeUnmount(() => {
  cleanup?.()
  cleanup = undefined
})

// The top flap falls on its hinge, the bottom of the next letter lands,
// and the lower half darkens for a moment under the falling flap.
watch(flip, (f) => {
  if (!f) {
    return
  }
  const half = FLIP / 2
  const topEl = topRef.value?.$el as HTMLElement | undefined
  const bottomEl = bottomRef.value?.$el as HTMLElement | undefined
  topEl?.animate(
    [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }],
    { duration: half, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' },
  )
  bottomEl?.animate(
    [{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }],
    { duration: half, delay: half, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)', fill: 'both' },
  )
  shadeRef.value?.animate(
    [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }],
    { duration: FLIP, easing: 'linear' },
  )
}, { flush: 'post' })
</script>

<template>
  <span
    aria-hidden="true"
    :class="cn(
      'relative inline-block h-[1.15em] w-[0.72em] rounded-[0.12em] bg-zinc-900 text-zinc-50 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)] [perspective:5em]',
      props.class,
    )"
  >
    <!-- Still halves: the next letter's top, the old letter's bottom. -->
    <SplitFlapHalf :char="flip ? flip.to : shown" half="top" />
    <SplitFlapHalf :char="flip ? flip.from : shown" half="bottom" />
    <span
      ref="shade"
      class="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 rounded-b-[0.12em] bg-black/50 opacity-0"
    />
    <template v-if="flip">
      <SplitFlapHalf
        :key="`t-${flip.id}`"
        ref="top"
        :char="flip.from"
        half="top"
        style="transform-origin: 50% 100%"
      />
      <SplitFlapHalf
        :key="`b-${flip.id}`"
        ref="bottom"
        :char="flip.to"
        half="bottom"
        style="transform-origin: 50% 0%; transform: rotateX(90deg)"
      />
    </template>
    <!-- The hinge. -->
    <span class="pointer-events-none absolute inset-x-0 top-1/2 h-[0.04em] -translate-y-1/2 bg-black/70" />
  </span>
</template>
