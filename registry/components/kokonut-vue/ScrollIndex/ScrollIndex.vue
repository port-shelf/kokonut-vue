<!--
  Scroll Index: a section rail for long pages, with a tick per heading that you can hover, click or drag to scrub.
  Ported from Kokonut UI's scroll-index (https://kokonutui.com/docs/navigation/scroll-index, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { IndexSection, ScrollIndexEngine } from './scrollIndex'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import SampleArticle from './SampleArticle.vue'
import { createScrollIndex, RAIL } from './scrollIndex'

export interface ScrollIndexProps {
  /** Which headings get a tick. */
  selector?: string
  /**
   * `self`: the component scrolls its own box (default).
   * `window`: the page scrolls and the rail sticks beside the content.
   */
  scroller?: 'self' | 'window'
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ScrollIndexProps>(), {
  selector: 'h2, h3',
  scroller: 'self',
})

defineSlots<{
  /** The content to index. Defaults to a sample article. */
  default?: () => unknown
}>()

const boxRef = useTemplateRef<HTMLDivElement>('box')
const contentRef = useTemplateRef<HTMLDivElement>('content')
const railRef = useTemplateRef<HTMLDivElement>('rail')
const headRef = useTemplateRef<HTMLSpanElement>('head')
const labelRef = useTemplateRef<HTMLSpanElement>('label')
// The tick buttons, kept outside reactive state: the engine reads them every frame.
const ticks: (HTMLButtonElement | null)[] = []
const sections = shallowRef<IndexSection[]>([])
let engine: ScrollIndexEngine | null = null

function start(): void {
  const box = boxRef.value
  const content = contentRef.value
  const rail = railRef.value
  const head = headRef.value
  const label = labelRef.value
  if (!(box && content && rail && head && label)) {
    return
  }
  engine = createScrollIndex({
    box,
    content,
    rail,
    head,
    label,
    ticks,
    selector: props.selector,
    scroller: props.scroller,
    onSections: (list) => {
      sections.value = list
    },
  })
}

function stop(): void {
  engine?.dispose()
  engine = null
}

onMounted(start)
onBeforeUnmount(stop)
watch([() => props.selector, () => props.scroller], () => {
  stop()
  start()
}, { flush: 'post' })

function setTick(index: number, el: unknown): void {
  ticks[index] = el as HTMLButtonElement | null
}

function onTickKey(index: number, event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
    return
  }
  event.preventDefault()
  const next = Math.min(
    Math.max(index + (event.key === 'ArrowDown' ? 1 : -1), 0),
    sections.value.length - 1,
  )
  ticks[next]?.focus()
}

function onTickClick(index: number, event: MouseEvent): void {
  // Pointer clicks are handled by the rail; this is the keyboard.
  if (event.detail === 0) {
    engine?.jump(index)
  }
}

function onTickBlur(): void {
  labelRef.value?.style.setProperty('opacity', '0')
}

const isSelf = computed(() => props.scroller === 'self')
</script>

<template>
  <div
    :class="cn(
      'relative w-full',
      isSelf
        && 'h-[520px] overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950',
      !isSelf && 'grid grid-cols-[minmax(0,1fr)_3rem] gap-6',
      props.class,
    )"
  >
    <!-- A box that scrolls has to take focus, or the keyboard can't scroll it. -->
    <!-- eslint-disable-next-line vue-a11y/no-noninteractive-tabindex -->
    <div
      ref="box"
      :aria-label="isSelf ? 'Article' : undefined"
      :class="cn(
        isSelf
          && 'h-full overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-inset dark:focus-visible:ring-zinc-400',
      )"
      :role="isSelf ? 'region' : undefined"
      :tabindex="isSelf ? 0 : undefined"
    >
      <div ref="content" :class="cn(isSelf && 'py-8 pr-16 pl-6 sm:pl-10')">
        <slot v-if="$slots.default" />
        <SampleArticle v-else />
      </div>
    </div>

    <nav
      aria-label="Sections"
      :class="cn(
        'z-10 flex w-12 justify-end',
        isSelf
          ? 'absolute top-1/2 right-3 -translate-y-1/2'
          : 'sticky top-[calc(50vh-140px)] h-fit self-start',
      )"
    >
      <div
        ref="rail"
        class="relative w-full cursor-pointer touch-none select-none data-[dragging]:cursor-grabbing"
        :style="{ height: `${RAIL}px` }"
      >
        <button
          v-for="(section, index) in sections"
          :key="`${index}-${section.text}`"
          :ref="(el) => setTick(index, el)"
          :aria-label="section.text"
          :class="cn(
            'absolute right-0 h-4 -translate-y-1/2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
            section.level <= 2 ? 'w-3.5' : 'w-2',
          )"
          data-state="ahead"
          :style="{ top: `${(section.pos * 100).toFixed(3)}%` }"
          :tabindex="index === 0 ? 0 : -1"
          type="button"
          @blur="onTickBlur"
          @click="onTickClick(index, $event)"
          @focus="engine?.show(index)"
          @keydown="onTickKey(index, $event)"
        >
          <span class="absolute top-1/2 right-0 h-[1.5px] w-full origin-right -translate-y-1/2 scale-x-[var(--swell,1)] rounded-full bg-zinc-500 in-data-[state=current]:bg-blue-500 in-data-[state=passed]:bg-zinc-900 transition-colors duration-200 ease-out dark:bg-zinc-500 dark:in-data-[state=current]:bg-blue-400 dark:in-data-[state=passed]:bg-zinc-100" />
        </button>
        <!-- Where the reader is, between ticks too. -->
        <span
          ref="head"
          aria-hidden="true"
          class="pointer-events-none absolute top-0 right-0 h-[2px] w-6 -translate-y-1/2 rounded-full bg-zinc-900 will-change-transform dark:bg-zinc-100"
        />
        <span
          ref="label"
          aria-hidden="true"
          class="pointer-events-none absolute top-0 right-9 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2 py-1 font-medium text-xs text-zinc-700 opacity-0 shadow-sm transition-[opacity,transform] duration-150 ease-out dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
        />
      </div>
    </nav>
  </div>
</template>
