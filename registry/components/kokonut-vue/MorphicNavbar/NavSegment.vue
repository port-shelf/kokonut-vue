<!--
  MorphicNavbar 的单个链接段：位移、淡出和圆角补丁都由 motion value 驱动。
  移植自 Kokonut UI 的 morphic-navbar 中的 Segment（https://kokonutui.com/docs/navigation/morphic-navbar，MIT）。
-->
<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import { motion, useTransform } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { capScale, clamp, round2 } from './utils'

const props = defineProps<{
  href: string
  name: string
  x: MotionValue<number>
  prevX?: MotionValue<number>
  nextX?: MotionValue<number>
  fold: MotionValue<number>
  /** Stays visible when the bar folds. */
  pinned: boolean
  hidden: boolean
  highlighted: boolean
  current: boolean
}>()

const emit = defineEmits<{
  select: []
  focus: [event: FocusEvent]
  hover: [event: PointerEvent, entering: boolean]
}>()

const SURFACE = 'bg-zinc-900 dark:bg-zinc-100'
const FOCUS_RING = 'outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-inset dark:focus-visible:ring-orange-600'

const transform = useTransform(() => `translate3d(${props.x.get()}px,0,0)`)
const opacity = useTransform(() => props.pinned ? 1 : round2(clamp(1 - props.fold.get() * 1.8, 0, 1)))
const leftCap = useTransform(() => props.prevX ? capScale(props.x.get() - props.prevX.get(), props.fold.get()) : 'scaleX(0)')
const rightCap = useTransform(() => props.nextX ? capScale(props.nextX.get() - props.x.get(), props.fold.get()) : 'scaleX(0)')

/**
 * In-page anchors scroll to their target and record the hash with
 * pushState. A native fragment navigation fires popstate, which routers
 * that animate page changes (view transitions) treat as a new page, and
 * re-clicking the current hash never settles one. A hash with no element
 * (like the demo's) only moves the split.
 */
function followHash(event: MouseEvent, href: string): void {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return
  event.preventDefault()
  const target = document.getElementById(decodeURIComponent(href.slice(1)))
  if (!target)
    return
  target.scrollIntoView()
  if (window.location.hash !== href)
    window.history.pushState(null, '', href)
}

function onClick(event: MouseEvent): void {
  emit('select')
  if (props.href.startsWith('#'))
    followHash(event, props.href)
}
</script>

<template>
  <motion.div
    :class="cn('relative', pinned ? 'z-20' : 'z-10', hidden && 'pointer-events-none')"
    :style="{ transform, opacity }"
    @pointerenter="emit('hover', $event, true)"
    @pointerleave="emit('hover', $event, false)"
  >
    <a
      data-nav-link=""
      :aria-current="current ? 'page' : undefined"
      :class="cn(
        'relative flex h-9 items-center rounded-xl px-4 font-medium text-sm transition-colors duration-150',
        SURFACE,
        FOCUS_RING,
        highlighted
          ? 'text-white dark:text-zinc-950'
          : 'text-zinc-400 hover:text-zinc-100 dark:text-zinc-500 dark:hover:text-zinc-800',
      )"
      draggable="false"
      :href="href"
      :inert="hidden || undefined"
      @click="onClick"
      @dragstart.prevent
      @focus="emit('focus', $event)"
    >
      <motion.span
        v-if="prevX"
        aria-hidden="true"
        :class="cn('absolute inset-y-0 -left-px w-3 origin-left', SURFACE)"
        :style="{ transform: leftCap }"
      />
      <motion.span
        v-if="nextX"
        aria-hidden="true"
        :class="cn('absolute inset-y-0 -right-px w-3 origin-right', SURFACE)"
        :style="{ transform: rightCap }"
      />
      <span class="relative">{{ name }}</span>
      <span
        aria-hidden="true"
        :class="cn(
          'absolute bottom-1.5 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded-full bg-orange-500 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
          highlighted ? 'scale-x-100' : 'scale-x-0',
        )"
      />
    </a>
  </motion.div>
</template>
