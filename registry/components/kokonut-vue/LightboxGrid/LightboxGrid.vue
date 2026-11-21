<!--
  Lightbox Grid: a photo grid whose thumbnails grow into a full view. The open photo is the same element at every moment: a transform and a crop take it from its slot to the middle of the screen and back, wherever it was dragged to.
  Ported from Kokonut UI's lightbox-grid (https://kokonutui.com/docs/cards/lightbox-grid, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { LightboxImage } from '.'
import type { Frame, Rect } from './geometry'
import { animate, useMotionValue, useReducedMotion } from 'motion-v'
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_IMAGES } from './defaults'
import { CLOSE, EASE, fitRect, isVisible, OPEN, openClip, thumbFrame } from './geometry'
import LightboxViewer from './LightboxViewer.vue'

export interface LightboxGridProps {
  images?: LightboxImage[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<LightboxGridProps>(), {
  images: () => DEFAULT_IMAGES,
})

const active = shallowRef<number | null>(null)
const rect = shallowRef<Rect | null>(null)
const settled = shallowRef(false)
const closing = shallowRef(false)
const thumbs: (HTMLButtonElement | null)[] = []
let closeTimer = 0
const reduceMotion = useReducedMotion()
const x = useMotionValue(0)
const y = useMotionValue(0)
const scale = useMotionValue(1)
const clip = useMotionValue(openClip())
const alpha = useMotionValue(1)
const fade = useMotionValue(0)

function frameFor(index: number, open: Rect): Frame | null {
  const thumb = thumbs[index]
  if (!thumb)
    return null
  const box = thumb.getBoundingClientRect()
  if (!isVisible(box))
    return null
  const radius
    = Number.parseFloat(getComputedStyle(thumb).borderTopLeftRadius) || 0
  return thumbFrame(open, box, props.images[index] as LightboxImage, radius)
}

function open(index: number): void {
  const target = fitRect(props.images[index] as LightboxImage)
  const from = frameFor(index, target)
  active.value = index
  rect.value = target
  closing.value = false
  settled.value = false
  alpha.set(1)
  if (!from || reduceMotion.value) {
    x.set(0)
    y.set(0)
    scale.set(1)
    clip.set(openClip())
    fade.set(0)
    alpha.set(0)
    animate(alpha, 1, { duration: 0.18 })
    animate(fade, 1, { duration: 0.18 }).then(() => {
      settled.value = true
    })
    return
  }
  x.set(from.x)
  y.set(from.y)
  scale.set(from.scale)
  clip.set(from.clip)
  fade.set(0)
  animate(x, 0, OPEN)
  animate(y, 0, OPEN)
  animate(scale, 1, OPEN)
  animate(clip, openClip(), OPEN)
  animate(fade, 1, { duration: 0.3, ease: EASE }).then(() => {
    settled.value = true
  })
}

function close(velocity?: { x: number, y: number }): void {
  if (active.value === null || !rect.value || closing.value)
    return
  closing.value = true
  const index = active.value
  // Instant, so the slot is measured where it will be (pages often scroll smoothly).
  thumbs[index]?.scrollIntoView({
    behavior: 'instant',
    block: 'nearest',
    inline: 'nearest',
  })
  const to = frameFor(index, rect.value)
  const finish = (): void => {
    active.value = null
    rect.value = null
    closing.value = false
    thumbs[index]?.focus({ preventScroll: true })
  }
  if (!to || reduceMotion.value) {
    animate(alpha, 0, { duration: 0.16 })
    animate(fade, 0, { duration: 0.16 }).then(finish)
    return
  }
  // A flick carries its speed into the flight home.
  const vx = (velocity?.x ?? 0) * 1000
  const vy = (velocity?.y ?? 0) * 1000
  animate(x, to.x, { ...CLOSE, velocity: vx })
  animate(y, to.y, { ...CLOSE, velocity: vy })
  animate(scale, to.scale, CLOSE)
  animate(clip, to.clip, CLOSE)
  animate(fade, 0, { duration: 0.28, ease: EASE })
  // The clip spring settles last; reveal the thumbnail when it lands.
  closeTimer = window.setTimeout(finish, 420)
}

function step(direction: 1 | -1): void {
  // Mid-close, the photo is already flying home to this slot.
  if (active.value === null || closing.value)
    return
  const next = active.value + direction
  if (next < 0 || next >= props.images.length)
    return
  active.value = next
  rect.value = fitRect(props.images[next] as LightboxImage)
  y.set(0)
  scale.set(1)
  clip.set(openClip())
  fade.set(1)
  if (reduceMotion.value) {
    x.set(0)
    alpha.set(1)
    return
  }
  // The next photo slides in from the side it was swiped from.
  x.set(direction * 72)
  alpha.set(0)
  animate(x, 0, { duration: 0.32, ease: EASE })
  animate(alpha, 1, { duration: 0.22, ease: EASE })
}

onBeforeUnmount(() => window.clearTimeout(closeTimer))

// Lock the page behind the viewer and keep the open photo fitted.
watch([active, () => props.images], ([index], _previous, onCleanup) => {
  if (index === null)
    return
  const root = document.documentElement
  const previous = root.style.overflow
  root.style.overflow = 'hidden'
  const onResize = (): void => {
    rect.value = fitRect(props.images[index] as LightboxImage)
  }
  window.addEventListener('resize', onResize)
  onCleanup(() => {
    root.style.overflow = previous
    window.removeEventListener('resize', onResize)
  })
}, { flush: 'post' })
</script>

<template>
  <div :class="cn('w-full max-w-xl', props.class)">
    <ul class="grid grid-cols-3 gap-2">
      <li
        v-for="(image, index) in images"
        :key="image.src"
        :class="cn(index === 0 && 'col-span-2 row-span-2')"
      >
        <!-- The open photo has left its slot; the slot stays empty until it returns. -->
        <button
          :ref="(node) => { thumbs[index] = node as HTMLButtonElement | null }"
          :aria-label="`Open ${image.alt}`"
          class="relative block aspect-square w-full overflow-hidden rounded-xl bg-zinc-100 outline-offset-2 focus-visible:outline-2 focus-visible:outline-zinc-900 dark:bg-zinc-800 dark:focus-visible:outline-white"
          :style="{ opacity: active === index ? 0 : 1 }"
          type="button"
          @click="open(index)"
        >
          <img
            alt=""
            class="absolute inset-0 h-full w-full object-cover transition-[filter] duration-200 hover:brightness-95"
            draggable="false"
            loading="lazy"
            sizes="(max-width: 640px) 66vw, 384px"
            :src="image.src"
          >
        </button>
      </li>
    </ul>
    <Teleport to="body">
      <LightboxViewer
        v-if="active !== null && rect"
        :alpha="alpha"
        :clip="clip"
        :fade="fade"
        :images="images"
        :index="active"
        :rect="rect"
        :scale="scale"
        :settled="settled && !closing"
        :x="x"
        :y="y"
        @close="close"
        @step="step"
      />
    </Teleport>
  </div>
</template>
