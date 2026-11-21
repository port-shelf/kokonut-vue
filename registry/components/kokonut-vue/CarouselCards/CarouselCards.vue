<!--
  Carousel Cards (Momentum Rail): a card rail you can flick with the mouse, with a spring snap, rubber-banded ends and scroll-driven cover-flow depth.
  Ported from Kokonut UI's carousel-cards (https://kokonutui.com/docs/cards/carousel-cards, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { RailItem } from '.'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_ITEMS } from './defaults'
import { createMomentumRail } from './momentum'
import RailCard from './RailCard.vue'

export interface CarouselCardsProps {
  items?: RailItem[]
  title?: string
  eyebrow?: string
  /** Ids saved on first render. */
  defaultFavorites?: string[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<CarouselCardsProps>(), {
  items: () => DEFAULT_ITEMS,
  title: 'Weekend escapes',
  eyebrow: 'Picked for this autumn',
  defaultFavorites: () => [],
})

const emit = defineEmits<{
  /** Called when a card's heart is toggled, with the item id and new state. */
  toggleFavorite: [id: string, favorite: boolean]
  /** Called when a card without an `href` is clicked or activated. */
  select: [item: RailItem]
}>()

// `aria-disabled` rather than `disabled` at the ends, so focus stays put.
const ARROW_CLASS
  = 'grid size-8 cursor-pointer place-items-center rounded-full border border-zinc-200 bg-white text-zinc-900 transition-[background-color,opacity] duration-150 ease-out hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-zinc-900 focus-visible:outline-offset-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:aria-disabled:hover:bg-zinc-950 dark:focus-visible:outline-zinc-100 dark:hover:bg-zinc-900'

const scroller = useTemplateRef<HTMLElement>('scroller')
const track = useTemplateRef<HTMLUListElement>('track')
const active = shallowRef(0)
const saved = shallowRef<ReadonlySet<string>>(new Set(props.defaultFavorites))
let rail: ReturnType<typeof createMomentumRail> | null = null

onMounted(() => {
  if (scroller.value && track.value)
    rail = createMomentumRail(scroller.value, track.value, (index) => { active.value = index })
})

onBeforeUnmount(() => {
  rail?.dispose()
  rail = null
})

function toggleSaved(id: string): void {
  const next = !saved.value.has(id)
  const copy = new Set(saved.value)
  if (next)
    copy.add(id)
  else
    copy.delete(id)
  saved.value = copy
  emit('toggleFavorite', id, next)
}

function step(delta: number): void {
  if (rail)
    rail.goTo(rail.currentIndex() + delta)
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}
</script>

<template>
  <section
    :aria-label="title"
    aria-roledescription="carousel"
    :class="cn('@container/rail w-full py-4 @3xl/rail:[--rail-card:16rem] @md/rail:[--rail-card:15rem] [--rail-card:13.5rem]', props.class)"
  >
    <div class="mb-2 flex items-end justify-between gap-4 px-4">
      <div class="min-w-0">
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          {{ eyebrow }}
        </p>
        <h2 class="truncate font-semibold text-lg text-zinc-900 tracking-tight dark:text-zinc-100">
          {{ title }}
        </h2>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <span aria-live="polite" class="mr-1 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
          <span class="sr-only">{{ 'Card ' }}</span>{{ pad(active + 1) }}<span aria-hidden="true">{{ ' / ' }}</span><span class="sr-only">{{ ' of ' }}</span>{{ pad(items.length) }}
        </span>
        <button :aria-disabled="active === 0" aria-label="Previous" :class="ARROW_CLASS" type="button" @click="step(-1)">
          <ChevronLeft aria-hidden="true" class="size-4" />
        </button>
        <button :aria-disabled="active === items.length - 1" aria-label="Next" :class="ARROW_CLASS" type="button" @click="step(1)">
          <ChevronRight aria-hidden="true" class="size-4" />
        </button>
      </div>
    </div>

    <!-- A focusable scroller is how keyboard users reach the arrow keys. -->
    <!-- eslint-disable-next-line vue-a11y/no-noninteractive-tabindex -->
    <section
      ref="scroller"
      :aria-label="`${title}, use arrow keys to move`"
      class="relative snap-x snap-mandatory overflow-x-auto overscroll-x-contain py-6 outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-inset data-[dragging=true]:cursor-grabbing data-[free=true]:snap-none dark:focus-visible:ring-zinc-100 [&::-webkit-scrollbar]:hidden [@media(pointer:fine)]:cursor-grab [@media(pointer:fine)]:select-none"
      tabindex="0"
    >
      <ul ref="track" class="relative flex w-max gap-4 px-[calc(50cqw-var(--rail-card)/2)]">
        <RailCard
          v-for="item in items"
          :key="item.id"
          :item="item"
          :saved="saved.has(item.id)"
          @select="emit('select', $event)"
          @toggle-saved="toggleSaved"
        />
      </ul>
    </section>
  </section>
</template>

<!--
  Depth runs off the main thread: each card is a view timeline on the inline
  axis (0% entering on the right, 50% centered, 100% leaving on the left).
  Browsers without scroll-driven animations get flat cards with every
  detail visible. Reduced motion keeps only the details fade.
-->
<style>
@keyframes kokonutui-rail-tilt {
  0% { transform: perspective(900px) translateZ(-180px) rotateY(-14deg); }
  50% { transform: perspective(900px) translateZ(0) rotateY(0deg); }
  100% { transform: perspective(900px) translateZ(-180px) rotateY(14deg); }
}
@keyframes kokonutui-rail-parallax {
  from { transform: translate3d(calc(var(--rail-depth) * -1), 0, 0); }
  to { transform: translate3d(var(--rail-depth), 0, 0); }
}
@keyframes kokonutui-rail-details {
  0%, 32% { opacity: 0; transform: translate3d(0, 6px, 0); }
  45%, 55% { opacity: 1; transform: translate3d(0, 0, 0); }
  68%, 100% { opacity: 0; transform: translate3d(0, 6px, 0); }
}
@supports (animation-timeline: view()) {
  .kokonutui-rail-card { view-timeline: --kokonutui-rail inline; }
  .kokonutui-rail-details {
    animation: kokonutui-rail-details linear both;
    animation-timeline: --kokonutui-rail;
  }
  @media (prefers-reduced-motion: no-preference) {
    .kokonutui-rail-tilt {
      animation: kokonutui-rail-tilt linear both;
      animation-timeline: --kokonutui-rail;
    }
    .kokonutui-rail-layer {
      animation: kokonutui-rail-parallax linear both;
      animation-timeline: --kokonutui-rail;
    }
  }
}
</style>
