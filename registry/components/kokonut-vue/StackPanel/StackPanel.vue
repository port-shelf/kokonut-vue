<!--
  Stack Panel: a panel that drills into pages, like settings on a phone. A row opens its page from the right while its label flies up to become the title; swipe the page right, or press Back or Escape, to return.
  Ported from Kokonut UI's stack-panel (https://kokonutui.com/docs/navigation/stack-panel, MIT).
-->
<script setup lang="ts">
import type { PanInfo } from 'motion-v'
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { StackPage, StackRow } from '.'
import type { Origin } from './stack'
import { ChevronLeft } from '@lucide/vue'
import { animate, AnimatePresence, motion, MotionConfig, useMotionValue, useTransform } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { HEIGHT, PARALLAX, POP_DISTANCE, POP_VELOCITY, PUSH } from './stack'
import StackPageView from './StackPageView.vue'
import StackTitle from './StackTitle.vue'

export interface StackPanelProps {
  /** The pages by id. Required upstream; defaults to none here so the component renders with no props (SSR test). */
  pages?: Record<string, StackPage>
  /** The page the panel starts on. Required upstream; defaults to '' here for the same reason. */
  root?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<StackPanelProps>(), {
  pages: () => ({}),
  root: '',
})

const stack = ref<string[]>([props.root])
const origin = shallowRef<Origin | null>(null)
const direction = ref<1 | -1>(1)
// "auto" until the first page is measured, so the server render has a
// height too.
const height = ref<number | 'auto'>('auto')
const busy = ref(false)
const panelRef = useTemplateRef<HTMLDivElement>('panel')
const bodyRef = useTemplateRef<ComponentPublicInstance>('body')
const backRef = useTemplateRef<ComponentPublicInstance>('back')
let observer: ResizeObserver | null = null
let watchSize: ResizeObserver | null = null
// The row that opened each page, so Back can hand focus to it again.
const openers: string[] = []
// The top page's offset; the page underneath is derived from it, so a
// push, a pop and a swipe all move both pages together.
const x = useMotionValue(0)
const width = ref(360)
const underX = useTransform(x, v => -PARALLAX * (width.value - v))
const shade = useTransform(x, computed(() => [0, width.value]), [0.06, 0])

const top = computed(() => stack.value.at(-1) ?? props.root)
const under = computed(() => stack.value.length > 1 ? stack.value.at(-2) : undefined)
const parent = computed(() => under.value ? props.pages[under.value] : undefined)

function bodyEl(): HTMLElement | null {
  return (bodyRef.value?.$el as HTMLElement | undefined) ?? null
}

onMounted(() => {
  const body = bodyEl()
  if (!body) {
    return
  }
  watchSize = new ResizeObserver(() => {
    width.value = body.clientWidth
  })
  watchSize.observe(body)
})

onBeforeUnmount(() => {
  watchSize?.disconnect()
  observer?.disconnect()
})

// The panel's height follows the page on top.
function measure(node: unknown): void {
  const el = node as HTMLDivElement | null
  observer?.disconnect()
  if (!el) {
    return
  }
  observer = new ResizeObserver(() => {
    height.value = el.offsetHeight
  })
  observer.observe(el)
}

// React's flushSync(() => setStack(...)) commits the new stack before the
// next line runs; here that is `await nextTick()` after setting it.
async function push(row: StackRow, label: HTMLElement): Promise<void> {
  row.onSelect?.()
  if (!(row.to && props.pages[row.to]) || busy.value) {
    return
  }
  const box = panelRef.value?.getBoundingClientRect()
  const rect = label.getBoundingClientRect()
  origin.value = box
    ? {
        left: rect.left - box.left,
        top: rect.top - box.top,
        height: rect.height,
        fontSize: Number.parseFloat(getComputedStyle(label).fontSize),
      }
    : null
  direction.value = 1
  busy.value = true
  x.set(width.value)
  const to = row.to
  openers.push(row.id)
  stack.value = [...stack.value, to]
  await nextTick()
  animate(x, 0, PUSH).then(() => {
    busy.value = false
  })
  const back = backRef.value?.$el as HTMLElement | undefined
  back?.focus({ preventScroll: true })
}

function pop(): void {
  if (stack.value.length < 2 || busy.value) {
    return
  }
  origin.value = null
  direction.value = -1
  busy.value = true
  const opener = openers.pop()
  const hadFocus = panelRef.value?.contains(document.activeElement)
  animate(x, width.value, { ...PUSH, duration: 0.34 }).then(async () => {
    // Both in one frame: the old top unmounts as the offset resets.
    stack.value = stack.value.slice(0, -1)
    await nextTick()
    x.set(0)
    busy.value = false
    // The focused Back button or row just unmounted; land on the row that
    // opened the page instead of dropping focus to the document.
    if (hadFocus && opener) {
      const rows = bodyEl()?.querySelectorAll<HTMLElement>(
        `[data-row="${CSS.escape(opener)}"]`,
      )
      const row = [...(rows ?? [])].find(el => !el.closest('[inert]'))
      row?.focus({ preventScroll: true })
    }
  })
}

function onDragEnd(_: unknown, info: PanInfo): void {
  if (x.get() > width.value * POP_DISTANCE || info.velocity.x > POP_VELOCITY) {
    pop()
  }
  else {
    animate(x, 0, PUSH)
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && stack.value.length > 1) {
    event.preventDefault()
    pop()
  }
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <!-- Escape is a shortcut for the Back button. -->
    <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
    <div
      ref="panel"
      v-bind="$attrs"
      :class="cn(
        'relative w-full max-w-sm overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950',
        props.class,
      )"
      @keydown="onKeyDown"
    >
      <div class="relative z-10 flex h-12 items-center border-zinc-100 border-b bg-white px-2 dark:border-zinc-900 dark:bg-zinc-950">
        <AnimatePresence :initial="false">
          <motion.button
            v-if="parent"
            key="back"
            ref="back"
            :animate="{ opacity: 1 }"
            class="relative z-10 flex max-w-[30%] items-center rounded-lg py-1.5 pr-2 pl-1 text-sm text-zinc-600 outline-none transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 dark:focus-visible:ring-zinc-400"
            :exit="{ opacity: 0 }"
            :initial="{ opacity: 0 }"
            :transition="{ duration: 0.18 }"
            type="button"
            @click="pop"
          >
            <ChevronLeft aria-hidden="true" class="size-4 shrink-0" />
            <span class="truncate">{{ parent.title }}</span>
          </motion.button>
        </AnimatePresence>
        <AnimatePresence :initial="false">
          <StackTitle
            :key="`${top}-${stack.length}`"
            :direction="direction"
            :origin="origin"
            :panel="panelRef"
            :text="pages[top]?.title ?? ''"
          />
        </AnimatePresence>
      </div>

      <motion.div
        ref="body"
        :animate="{ height }"
        class="relative"
        :transition="HEIGHT"
      >
        <motion.div
          v-if="under && pages[under]"
          :key="`under-${under}-${stack.length - 1}`"
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 top-0"
          :inert="true"
          :style="{ x: underX }"
        >
          <StackPageView :page="pages[under]" />
          <motion.div
            class="absolute inset-0 bg-black"
            :style="{ opacity: shade }"
          />
        </motion.div>
        <motion.div
          v-if="pages[top]"
          :key="`${top}-${stack.length}`"
          class="relative bg-white dark:bg-zinc-950"
          :drag="stack.length > 1 && !busy ? 'x' : false"
          :drag-constraints="{ left: 0, right: 0 }"
          drag-direction-lock
          :drag-elastic="{ left: 0, right: 1 }"
          :drag-momentum="false"
          :style="{
            x,
            boxShadow:
              stack.length > 1 ? '-8px 0 24px -12px rgb(0 0 0 / 0.18)' : '',
          }"
          @drag-end="onDragEnd"
        >
          <StackPageView :measure-ref="measure" :page="pages[top]" @open="push" />
        </motion.div>
      </motion.div>
    </div>
  </MotionConfig>
</template>
