<!--
  Shape Hero: a landing hero where shapes drop in, pile up under the headline and can be grabbed and thrown.
  Ported from Kokonut UI's shape-hero (https://kokonutui.com/docs/backgrounds/shape-hero, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { HeroShape } from './defaults'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_SHAPES } from './defaults'
import { hasContent, ShapeContent } from './ShapeContent'
import { createShapeHero } from './shapeHero'

export interface ShapeHeroProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Heading element for the title, so the page decides where its `h1` is. */
  as?: 'h1' | 'h2' | 'h3' | 'p'
  /** Shapes that drop into the hero, pile up and can be thrown around. */
  shapes?: HeroShape[]
  /** Share of the hero's area the pile may fill; extra shapes are left out. */
  fill?: number
}

const props = withDefaults(defineProps<ShapeHeroProps>(), {
  as: 'h1',
  shapes: () => DEFAULT_SHAPES,
  fill: 0.3,
})

defineSlots<{
  /** Small line above the title, such as a badge or a link. Nothing is shown unless provided. */
  eyebrow?: () => unknown
  /** The title. Provide an empty slot for an empty heading. */
  title?: () => unknown
  /** Text under the title. Provide an empty slot to leave it out. */
  description?: () => unknown
  /** Call-to-action buttons under the description. Provide an empty slot to leave them out. */
  actions?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLElement>('root')
const layerRef = useTemplateRef<HTMLDivElement>('layer')

// Shapes start hidden and are shown once placed. The loop writes `visibility`
// and `transform` straight to the element, so they are not bound with :style:
// a re-render would write the initial values back over them.
const HIDDEN = { visibility: 'hidden' }
const vShapeHidden = {
  created(el: HTMLElement): void {
    el.style.visibility = 'hidden'
  },
  getSSRProps(): { style: typeof HIDDEN } {
    return { style: HIDDEN }
  },
}

// Restarts the drop when the set of shapes changes, not on every new array.
const shapeKey = computed(() => props.shapes.map(shape => shape.id).join('|'))

let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const layer = layerRef.value
  if (!(root && layer)) {
    return
  }
  return createShapeHero(root, layer, props.fill)
}

onMounted(() => {
  teardown = setup()
})

watch(() => [shapeKey.value, props.fill], () => {
  teardown?.()
  teardown = setup()
}, { flush: 'post' })

onBeforeUnmount(() => {
  teardown?.()
  teardown = undefined
})
</script>

<template>
  <section
    ref="root"
    :class="cn(
      'relative flex min-h-[720px] w-full flex-col items-center overflow-hidden bg-white px-6 pt-24 pb-24 text-zinc-900 sm:pt-28 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div
      ref="layer"
      aria-hidden="true"
      class="group/shapes absolute inset-0 touch-pan-y"
    >
      <div
        v-for="shape in shapes"
        :key="shape.id"
        v-shape-hidden
        :class="cn(
          'absolute top-0 left-0 flex cursor-grab touch-none select-none items-center justify-center whitespace-nowrap rounded-full will-change-transform group-data-dragging/shapes:cursor-grabbing',
          shape.className,
        )"
        data-shape=""
      >
        <ShapeContent :node="shape.content" />
      </div>
    </div>

    <div class="pointer-events-none relative flex max-w-2xl flex-col items-center text-center">
      <div v-if="$slots.eyebrow && hasContent($slots.eyebrow())" class="pointer-events-auto mb-6">
        <slot name="eyebrow" />
      </div>
      <component
        :is="as"
        class="text-balance font-semibold text-4xl tracking-tight sm:text-6xl"
      >
        <slot v-if="$slots.title" name="title" />
        <template v-else>
          Components with a little gravity
        </template>
      </component>
      <p
        v-if="!$slots.description || hasContent($slots.description())"
        class="mt-5 max-w-md text-pretty text-base text-zinc-500 sm:text-lg dark:text-zinc-400"
      >
        <slot v-if="$slots.description" name="description" />
        <template v-else>
          Copy-paste components for React, built with Tailwind CSS and Motion. Grab a shape and throw it.
        </template>
      </p>
      <div
        v-if="!$slots.actions || hasContent($slots.actions())"
        class="pointer-events-auto mt-8 flex flex-wrap items-center justify-center gap-3"
      >
        <slot v-if="$slots.actions" name="actions" />
        <template v-else>
          <button
            class="h-10 rounded-full bg-zinc-900 px-5 font-medium text-sm text-white transition-colors duration-150 ease-out hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            type="button"
          >
            Browse components
          </button>
          <button
            class="h-10 rounded-full border border-zinc-200 bg-white px-5 font-medium text-sm text-zinc-700 transition-colors duration-150 ease-out hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
            type="button"
          >
            Read the docs
          </button>
        </template>
      </div>
    </div>
  </section>
</template>
