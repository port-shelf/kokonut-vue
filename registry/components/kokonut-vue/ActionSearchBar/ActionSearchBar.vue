<!--
  Command Palette (ActionSearchBar): ⌘K command palette with nested pages, fuzzy matching and in-row action progress.
  Ported from Kokonut UI's action-search-bar (https://kokonutui.com/docs/navigation/action-search-bar, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { CommandItem, Entry, InputSource, Row, RunStatus } from './command'
import { Search } from '@lucide/vue'
import { animate, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  APPLE_PLATFORM,
  buildSections,
  EASE_OUT,
  findEntry,
  HOLD_MS,
  inOtherModal,
  isPaletteCombo,
  RECENT_LIMIT,
} from './command'
import { SAMPLE_ITEMS } from './defaults'
import Highlighted from './Highlighted.vue'
import { ItemIcon } from './ItemIcon'
import Kbd from './Kbd.vue'
import RowEnd from './RowEnd.vue'

export interface ActionSearchBarProps {
  /** The commands, grouped by their `group`. Rows with `children` open a nested page. */
  items?: CommandItem[]
  /** Ids shown under "Recent" before anything is typed. Running a row adds it. */
  defaultRecent?: string[]
  /**
   * Called when a row without children is chosen. Return a Promise to show a
   * spinner in the row until it settles; a rejection leaves the palette open.
   * `@select` works too.
   */
  onSelect?: (item: CommandItem, path: CommandItem[]) => unknown
  /** Whether the palette starts open. */
  defaultOpen?: boolean
  /**
   * ⌘K / Ctrl+K toggles the palette. By default it only does so while the
   * palette is focused or hovered, so the host page keeps its own ⌘K. Set
   * `true` to take ⌘K page-wide whenever the palette is on screen.
   */
  shortcut?: boolean
  /** The accessible name of the input. */
  label?: string
  /** The input's placeholder on the first page. */
  placeholder?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ActionSearchBarProps>(), {
  items: () => SAMPLE_ITEMS,
  defaultRecent: () => ['copy-link', 'theme-dark'],
  onSelect: undefined,
  defaultOpen: false,
  shortcut: false,
  label: 'Search commands',
  placeholder: 'Search or jump to…',
})

const emit = defineEmits<{
  /** Called with the new state whenever the palette opens or closes. */
  openChange: [open: boolean]
}>()

const uid = useId()
const inputId = `${uid}-input`
const listboxId = `${uid}-listbox`
function optionId(index: number): string {
  return `${uid}-option-${index}`
}

const reducedState = useReducedMotion()
const isMac = ref(true)

const open = ref(props.defaultOpen)
const query = ref('')
const stack = ref<CommandItem[]>([])
const activeIndex = ref(0)
const running = ref<{ key: string, phase: 'pending' | 'done' } | null>(null)
const recentIds = ref<string[]>([...props.defaultRecent])
const announcement = ref('')
// Set once the component has mounted, so the layout effects below also run
// for a palette that starts open.
const mounted = ref(false)

const rootRef = useTemplateRef<HTMLDivElement>('root')
const inputRef = useTemplateRef<HTMLInputElement>('input')
const panelRef = useTemplateRef<HTMLDivElement>('panel')
const bodyRef = useTemplateRef<HTMLDivElement>('body')
const contentRef = useTemplateRef<HTMLDivElement>('content')
const listRef = useTemplateRef<HTMLDivElement>('list')
let onScreen = true
let hovered = false
let fadeNextOpen = false
let slideNext: 0 | 1 | -1 = 0
let springUntil = 0
let returnFocus: HTMLElement | null = null
let holdTimer: number | undefined
let runToken = 0

const page = computed(() => stack.value.at(-1))
const recent = computed(() =>
  recentIds.value
    .map(id => findEntry(props.items, id))
    .filter((e): e is Entry => e !== undefined && !e.item.children)
    .slice(0, RECENT_LIMIT),
)
const sections = computed(() =>
  buildSections(page.value, props.items, query.value, recent.value),
)
const rows = computed(() => sections.value.flatMap(s => s.rows))
const highlighted = computed(() => Math.min(activeIndex.value, rows.value.length - 1))
const activeRow = computed(() => (open.value ? rows.value[highlighted.value] : undefined))
// Index of each section's first row, so a row knows its place in the whole list.
const sectionStarts = computed(() => {
  let start = 0
  return sections.value.map((section) => {
    const at = start
    start += section.rows.length
    return at
  })
})
const pagePlaceholder = computed(() => {
  const p = page.value
  return p ? (p.placeholder ?? `Search ${p.label.toLowerCase()}…`) : props.placeholder
})

/* -- open / close -- */

function setOpenState(next: boolean): void {
  open.value = next
  emit('openChange', next)
}

function openPalette(source: InputSource): void {
  if (open.value) {
    return
  }
  fadeNextOpen = source === 'pointer'
  activeIndex.value = 0
  setOpenState(true)
}

function closePalette(restoreFocus: boolean): void {
  window.clearTimeout(holdTimer)
  runToken += 1
  running.value = null
  setOpenState(false)
  query.value = ''
  stack.value = []
  activeIndex.value = 0
  const target = returnFocus
  returnFocus = null
  if (restoreFocus && target?.isConnected) {
    target.focus()
  }
}

onBeforeUnmount(() => window.clearTimeout(holdTimer))

/* -- ⌘K, only while the palette is on screen -- */

function onHotkey(e: KeyboardEvent): void {
  const root = rootRef.value
  if (
    !(isPaletteCombo(e) && root && onScreen)
    || e.defaultPrevented
  ) {
    return
  }
  const focused = document.activeElement
  const focusedInside = focused instanceof Node && root.contains(focused)
  if (!(props.shortcut || focusedInside || hovered)) {
    return
  }
  if (inOtherModal(focused, root)) {
    return
  }
  e.preventDefault()
  e.stopPropagation()
  if (open.value) {
    closePalette(true)
    return
  }
  if (focused instanceof HTMLElement && !focusedInside) {
    returnFocus = focused
  }
  inputRef.value?.focus()
  inputRef.value?.select()
  openPalette('keyboard')
}

let intersection: IntersectionObserver | undefined

onMounted(() => {
  isMac.value = APPLE_PLATFORM.test(navigator.userAgent)
  mounted.value = true
  const root = rootRef.value
  if (root) {
    intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true
    })
    intersection.observe(root)
  }
  // Capture, so the host page's ⌘K does not also fire when this one takes it.
  window.addEventListener('keydown', onHotkey, true)
})

onBeforeUnmount(() => {
  intersection?.disconnect()
  window.removeEventListener('keydown', onHotkey, true)
})

/* -- motion: fade on pointer open; slide + spring on pointer page change -- */

watch(open, () => {
  const panel = panelRef.value
  if (!(open.value && panel && fadeNextOpen)) {
    return
  }
  fadeNextOpen = false
  panel.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 120,
    easing: EASE_OUT,
  })
}, { flush: 'post' })

watch([open, reducedState, mounted], (_now, _prev, onCleanup) => {
  const body = bodyRef.value
  const content = contentRef.value
  if (!(open.value && body && content)) {
    return
  }
  const reduce = reducedState.value
  let controls: ReturnType<typeof animate> | undefined
  const fitHeight = (): void => {
    const h = `${content.offsetHeight}px`
    controls?.stop()
    if (!reduce && performance.now() < springUntil) {
      controls = animate(
        body,
        { height: h },
        { type: 'spring', bounce: 0, duration: 0.32 },
      )
    }
    else {
      body.style.height = h
    }
  }
  fitHeight()
  const ro = new ResizeObserver(fitHeight)
  ro.observe(content)
  onCleanup(() => {
    ro.disconnect()
    controls?.stop()
  })
}, { flush: 'post' })

watch(() => stack.value.length, () => {
  const list = listRef.value
  const dir = slideNext
  slideNext = 0
  if (!list || dir === 0) {
    return
  }
  list.animate(
    [
      {
        transform: reducedState.value ? 'none' : `translateX(${dir * 14}px)`,
        opacity: 0,
      },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 200, easing: EASE_OUT },
  )
}, { flush: 'post' })

// Keep the highlighted row inside the list's scroll box (never the page).
watch([open, highlighted, sections, mounted], () => {
  const list = listRef.value
  const row = document.getElementById(optionId(highlighted.value))
  if (!(open.value && list && row)) {
    return
  }
  const top = row.offsetTop
  const bottom = top + row.offsetHeight
  if (top < list.scrollTop + 6) {
    list.scrollTop = top - 30
  }
  else if (bottom > list.scrollTop + list.clientHeight - 6) {
    list.scrollTop = bottom - list.clientHeight + 6
  }
}, { flush: 'post' })

/* -- pages -- */

function pushPage(item: CommandItem, source: InputSource): void {
  if (source === 'pointer') {
    slideNext = 1
    springUntil = performance.now() + 150
  }
  stack.value = [...stack.value, item]
  query.value = ''
  activeIndex.value = 0
  announcement.value = `${item.label}, ${item.children?.length ?? 0} options`
}

function popPage(source: InputSource): void {
  const left = stack.value.at(-1)
  if (!left) {
    return
  }
  if (source === 'pointer') {
    slideNext = -1
    springUntil = performance.now() + 150
  }
  const nextStack = stack.value.slice(0, -1)
  stack.value = nextStack
  query.value = ''
  // Land back on the row that opened the page.
  const back = buildSections(nextStack.at(-1), props.items, '', recent.value)
    .flatMap(s => s.rows)
    .findIndex(r => r.key === left.id)
  activeIndex.value = Math.max(0, back)
  announcement.value = nextStack.at(-1)?.label ?? 'All commands'
  inputRef.value?.focus()
}

/* -- running -- */

function finishRun(row: Row, token: number): void {
  if (token !== runToken) {
    return
  }
  running.value = { key: row.key, phase: 'done' }
  announcement.value = `${row.item.label}, done`
  holdTimer = window.setTimeout(() => {
    if (token !== runToken) {
      return
    }
    recentIds.value = [row.item.id, ...recentIds.value.filter(id => id !== row.item.id)].slice(
      0,
      RECENT_LIMIT,
    )
    closePalette(returnFocus !== null)
  }, HOLD_MS)
}

function runRow(row: Row): void {
  runToken += 1
  const token = runToken
  const result = props.onSelect?.(row.item, [...stack.value, ...row.path])
  if (!(result instanceof Promise)) {
    finishRun(row, token)
    return
  }
  running.value = { key: row.key, phase: 'pending' }
  announcement.value = `Running ${row.item.label}`
  result.then(
    () => finishRun(row, token),
    () => {
      if (token === runToken) {
        running.value = null
        announcement.value = `${row.item.label} failed`
      }
    },
  )
}

function choose(row: Row, source: InputSource): void {
  if (running.value) {
    return
  }
  if (row.item.children) {
    pushPage(row.item, source)
  }
  else {
    runRow(row)
  }
}

function statusOf(row: Row): RunStatus | undefined {
  return running.value?.key === row.key ? running.value.phase : undefined
}

/* -- input -- */

function moveHighlight(step: number): void {
  const count = rows.value.length
  if (count > 0) {
    activeIndex.value = (Math.max(highlighted.value, 0) + step + count) % count
  }
}

function handleNavKey(e: KeyboardEvent): void {
  if (!open.value) {
    e.preventDefault()
    openPalette('keyboard')
    return
  }
  if (rows.value.length === 0) {
    return
  }
  e.preventDefault()
  if (e.key === 'Home' || e.key === 'End') {
    activeIndex.value = e.key === 'Home' ? 0 : rows.value.length - 1
  }
  else {
    moveHighlight(e.key === 'ArrowDown' ? 1 : -1)
  }
}

function handleEnter(e: KeyboardEvent): void {
  e.preventDefault()
  if (!open.value) {
    openPalette('keyboard')
  }
  else if (activeRow.value) {
    choose(activeRow.value, 'keyboard')
  }
}

function handleEscape(e: KeyboardEvent): void {
  if (open.value) {
    e.preventDefault()
    closePalette(true)
  }
  else if (query.value) {
    query.value = ''
  }
}

function handleKeyDown(e: KeyboardEvent): void {
  if (running.value && e.key !== 'Tab') {
    e.preventDefault()
    return
  }
  switch (e.key) {
    case 'ArrowDown':
    case 'ArrowUp':
    case 'Home':
    case 'End':
      handleNavKey(e)
      break
    case 'Enter':
      handleEnter(e)
      break
    case 'Backspace':
      if (open.value && query.value === '' && stack.value.length > 0) {
        e.preventDefault()
        popPage('keyboard')
      }
      break
    case 'Escape':
      handleEscape(e)
      break
    default:
      break
  }
}

function handleChange(e: Event): void {
  query.value = (e.target as HTMLInputElement).value
  activeIndex.value = 0
  openPalette('keyboard')
}

function handleInputPointerDown(e: PointerEvent): void {
  if (e.button === 0) {
    openPalette('pointer')
  }
}

// Close when focus leaves the whole palette (Tab away, click outside).
function handleBlur(e: FocusEvent): void {
  const next = e.relatedTarget
  if (open.value && !(next instanceof Node && (e.currentTarget as HTMLElement).contains(next))) {
    returnFocus = null
    closePalette(false)
  }
}

function onPointerEnter(e: PointerEvent): void {
  hovered = e.pointerType === 'mouse'
}

function onPointerLeave(): void {
  hovered = false
}

function onBackClick(i: number): void {
  if (i === stack.value.length - 1 && !running.value) {
    popPage('pointer')
  }
}

function onRowPointerMove(e: PointerEvent, index: number): void {
  if (
    e.pointerType === 'mouse'
    && !running.value
    && index !== highlighted.value
  ) {
    activeIndex.value = index
  }
}
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
  <div
    ref="root"
    :class="cn('relative h-[46px] w-full max-w-md', props.class)"
    @focusout="handleBlur"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
  >
    <div
      :class="cn(
        '@container/palette absolute inset-x-0 top-0 z-30 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950',
        open
          ? 'shadow-[0_16px_40px_-16px_rgb(0_0_0/0.2)] dark:shadow-[0_16px_40px_-16px_rgb(0_0_0/0.7)]'
          : 'shadow-xs',
      )"
    >
      <div class="flex h-11 items-center gap-2 px-3">
        <Search
          aria-hidden="true"
          class="size-4 shrink-0 text-zinc-400 dark:text-zinc-500"
        />
        <!-- Keep focus in the input; Backspace is the keyboard path. -->
        <button
          v-for="(p, i) in stack"
          :key="p.id"
          :aria-label="`Back from ${p.label}`"
          class="inline-flex h-6 shrink-0 items-center rounded-md bg-zinc-100 px-2 font-medium text-xs text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          tabindex="-1"
          type="button"
          @click="onBackClick(i)"
          @pointerdown.prevent
        >
          {{ p.label }}
        </button>
        <!-- eslint-disable-next-line vue-a11y/label-has-for -->
        <label class="sr-only" :for="inputId">{{ label }}</label>
        <input
          :id="inputId"
          ref="input"
          :aria-activedescendant="activeRow ? optionId(highlighted) : undefined"
          aria-autocomplete="list"
          :aria-controls="open ? listboxId : undefined"
          :aria-expanded="open"
          autocomplete="off"
          class="h-full min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-500 dark:text-zinc-100 dark:placeholder:text-zinc-400"
          :placeholder="pagePlaceholder"
          :readonly="running !== null"
          role="combobox"
          :spellcheck="false"
          type="text"
          :value="query"
          @input="handleChange"
          @keydown="handleKeyDown"
          @pointerdown="handleInputPointerDown"
        >
        <span
          v-if="!open"
          aria-hidden="true"
          class="flex shrink-0 gap-0.5"
        >
          <Kbd>{{ isMac ? '⌘' : 'Ctrl' }}</Kbd>
          <Kbd>K</Kbd>
        </span>
      </div>

      <!-- Keep focus in the input while pressing inside the list, so its blur never closes the palette before the click lands. -->
      <div
        v-if="open"
        ref="panel"
        @pointerdown.prevent
      >
        <div class="border-zinc-100 border-t dark:border-zinc-800/80" />
        <div ref="body" class="overflow-hidden">
          <div ref="content">
            <div
              :id="listboxId"
              ref="list"
              :aria-busy="running?.phase === 'pending'"
              :aria-label="page ? page.label : 'Commands'"
              class="relative max-h-72 overflow-y-auto overscroll-contain p-1.5"
              role="listbox"
            >
              <div
                v-for="(section, si) in sections"
                :key="section.key"
                :aria-labelledby="section.label ? `${uid}-${section.key}` : undefined"
                role="group"
              >
                <div
                  v-if="section.label"
                  :id="`${uid}-${section.key}`"
                  class="px-2 pt-2 pb-1 font-medium text-[11px] text-zinc-500 dark:text-zinc-400"
                  role="presentation"
                >
                  {{ section.label }}
                </div>
                <!-- Combobox pattern: focus stays in the input (aria-activedescendant) and keys are handled there. -->
                <!-- eslint-disable vue-a11y/interactive-supports-focus, vue-a11y/click-events-have-key-events -->
                <div
                  v-for="(row, ri) in section.rows"
                  :id="optionId(sectionStarts[si]! + ri)"
                  :key="row.key"
                  :aria-disabled="running !== null && !statusOf(row)"
                  :aria-selected="sectionStarts[si]! + ri === highlighted"
                  class="group/row flex h-9 cursor-default items-center gap-2.5 rounded-md px-2 text-sm text-zinc-700 aria-disabled:opacity-50 aria-selected:bg-zinc-100 dark:text-zinc-300 dark:aria-selected:bg-zinc-800/70"
                  role="option"
                  @click="choose(row, 'pointer')"
                  @pointermove="onRowPointerMove($event, sectionStarts[si]! + ri)"
                >
                  <!-- eslint-enable vue-a11y/interactive-supports-focus, vue-a11y/click-events-have-key-events -->
                  <span
                    aria-hidden="true"
                    class="flex size-4 shrink-0 items-center justify-center text-zinc-400 group-aria-selected/row:text-zinc-700 dark:text-zinc-500 dark:group-aria-selected/row:text-zinc-200"
                  >
                    <ItemIcon :icon="row.item.icon" />
                  </span>
                  <span class="min-w-0 flex-1 truncate">
                    <span
                      v-for="p in row.path"
                      :key="p.id"
                      class="text-zinc-600 dark:text-zinc-400"
                    >{{ p.label }}<span aria-hidden="true"> › </span></span>
                    <Highlighted :matches="row.matches" :text="row.item.label" />
                    <span v-if="row.item.children" class="sr-only">, opens a page</span>
                  </span>
                  <span class="flex shrink-0 items-center">
                    <RowEnd :item="row.item" :status="statusOf(row)" />
                  </span>
                </div>
              </div>
            </div>
            <p
              v-if="rows.length === 0"
              class="px-3 pt-1 pb-6 text-center text-sm text-zinc-500 dark:text-zinc-400"
            >
              No results for “{{ query.trim() }}”
            </p>
          </div>
        </div>
        <div class="flex items-center justify-between gap-3 border-zinc-100 border-t px-3 py-2 text-[11px] text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
          <span class="flex items-center gap-1.5">
            <span class="@xs/palette:flex hidden items-center gap-1.5">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
              <span class="mr-1.5">Navigate</span>
            </span>
            <Kbd>↵</Kbd>
            <span>{{ activeRow?.item.children ? 'Open' : 'Run' }}</span>
          </span>
          <span class="flex items-center gap-1.5">
            <template v-if="stack.length > 0">
              <Kbd>⌫</Kbd>
              <span class="mr-1.5">Back</span>
            </template>
            <Kbd>esc</Kbd>
            <span>Close</span>
          </span>
        </div>
      </div>
    </div>
    <span aria-live="polite" class="sr-only">{{ announcement }}</span>
  </div>
</template>
