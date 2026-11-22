<!--
  Save Button: a bookmark button that files into collections. Tap to save to the last one, then change it or make a new one from the strip.
  Ported from Kokonut UI's save-button (https://kokonutui.com/docs/buttons/save-button, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { SaveCollection } from '.'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { defaultCollections, STRIP_FOR, SWATCHES } from './defaults'
import Ribbon from './Ribbon.vue'
import SavePicker from './SavePicker.vue'

export interface SaveButtonProps {
  collections?: SaveCollection[]
  /** Where a tap saves to, by id. Defaults to the first collection. */
  defaultCollection?: string
  defaultSaved?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

type View = 'closed' | 'saved' | 'picking' | 'removed'

const props = withDefaults(defineProps<SaveButtonProps>(), {
  collections: () => defaultCollections(),
  defaultSaved: false,
})

const emit = defineEmits<{
  /** Called with the collection id when the item is saved. */
  save: [collectionId: string]
  /** Called with the collection id when the item is moved to another collection. */
  move: [collectionId: string]
  /** Called when the item is removed from saved. */
  remove: []
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const

// The panel sits under AnimatePresence, so it's found by query, not ref.
function findPanel(root: HTMLElement | null): Element | null {
  return root?.querySelector('[data-save-panel]') ?? null
}

function focusInPanel(root: HTMLElement | null): boolean {
  return Boolean(findPanel(root)?.contains(document.activeElement))
}

// Whatever closes or swaps the panel's content would drop focus on <body>,
// so it goes back to the button first.
function returnFocus(root: HTMLElement | null, button: HTMLElement | null): void {
  if (focusInPanel(root))
    button?.focus()
}

const collections = ref<SaveCollection[]>(props.collections.map(c => ({ ...c })))
const savedTo = ref<string | null>(
  props.defaultSaved
    ? (props.defaultCollection ?? props.collections[0]?.id ?? null)
    : null,
)
const lastUsed = ref(props.defaultCollection ?? props.collections[0]?.id ?? '')
const view = ref<View>('closed')
const draft = ref('')
const moved = ref(false)
const reduceMotion = useReducedMotion()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const buttonRef = useTemplateRef<HTMLButtonElement>('button')
const contentRef = useTemplateRef<HTMLDivElement>('content')
let hovering = false
let timer: ReturnType<typeof setTimeout> | undefined

const isOpen = computed(() => view.value !== 'closed')
const contentHeight = ref<number>()

// The strip grows into the picker and back by its measured height.
watch(isOpen, (open, _prev, onCleanup) => {
  const content = contentRef.value
  if (!(open && content)) {
    contentHeight.value = undefined
    return
  }
  const observer = new ResizeObserver(() => {
    contentHeight.value = content.offsetHeight
  })
  observer.observe(content)
  onCleanup(() => observer.disconnect())
}, { flush: 'post', immediate: true })

const saved = computed(() => savedTo.value !== null)
const current = computed(() => collections.value.find(c => c.id === savedTo.value))

// The strip closes on its own unless it is being read or used.
function schedule(ms = STRIP_FOR): void {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (!(hovering || focusInPanel(rootRef.value)))
      view.value = view.value === 'picking' ? view.value : 'closed'
  }, ms)
}

onBeforeUnmount(() => clearTimeout(timer))

watch(view, (now, _prev, onCleanup) => {
  if (now === 'closed')
    return
  const onPointer = (event: PointerEvent): void => {
    if (!rootRef.value?.contains(event.target as Node))
      view.value = 'closed'
  }
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      returnFocus(rootRef.value, buttonRef.value)
      view.value = 'closed'
    }
  }
  document.addEventListener('pointerdown', onPointer)
  document.addEventListener('keydown', onKey)
  onCleanup(() => {
    document.removeEventListener('pointerdown', onPointer)
    document.removeEventListener('keydown', onKey)
  })
})

// Opening the picker moves focus onto the collection it's saved in.
watch(view, (now) => {
  if (now === 'picking') {
    findPanel(rootRef.value)
      ?.querySelector<HTMLButtonElement>('[aria-current="true"]')
      ?.focus()
  }
}, { flush: 'post' })

function toggle(): void {
  if (saved.value) {
    savedTo.value = null
    view.value = 'removed'
    emit('remove')
    schedule(1600)
    return
  }
  savedTo.value = lastUsed.value
  moved.value = false
  view.value = 'saved'
  emit('save', lastUsed.value)
  schedule()
}

function moveTo(id: string): void {
  returnFocus(rootRef.value, buttonRef.value)
  const changed = id !== savedTo.value
  savedTo.value = id
  lastUsed.value = id
  moved.value = changed
  view.value = 'saved'
  if (changed)
    emit('move', id)
  schedule()
}

function create(): void {
  const name = draft.value.trim()
  if (!name)
    return
  const id = `${name.toLowerCase().replace(/\s+/g, '-')}-${collections.value.length}`
  const color = SWATCHES[collections.value.length % SWATCHES.length]
  collections.value = [...collections.value, { id, name, count: 0, color }]
  draft.value = ''
  moveTo(id)
}

function onPointerEnter(): void {
  hovering = true
}

function onPointerLeave(): void {
  hovering = false
  if (view.value === 'saved' || view.value === 'removed')
    schedule(1800)
}

function change(): void {
  clearTimeout(timer)
  view.value = 'picking'
}

const swap = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { duration: 0.2, ease: EASE_OUT })
</script>

<template>
  <div
    ref="root"
    :class="cn('relative inline-flex', props.class)"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
  >
    <button
      ref="button"
      :aria-pressed="saved"
      :class="cn(
        'inline-flex h-10 items-center gap-2 rounded-full border pr-4 pl-3.5 font-medium text-sm outline-none',
        'transition-colors duration-150 ease-out',
        'focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-950',
        saved
          ? 'border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white'
          : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-900',
      )"
      type="button"
      @click="toggle"
    >
      <Ribbon :reduce-motion="!!reduceMotion" :saved="saved" />
      <span class="relative inline-flex overflow-hidden">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="saved ? 'saved' : 'save'"
            :animate="{ y: 0, opacity: 1 }"
            :exit="{ y: saved ? -14 : 14, opacity: 0 }"
            :initial="{ y: saved ? 14 : -14, opacity: 0 }"
            :transition="swap"
          >
            {{ saved ? 'Saved' : 'Save' }}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>

    <AnimatePresence>
      <motion.div
        v-if="view !== 'closed'"
        key="panel"
        :animate="{ opacity: 1, y: 0, scale: 1 }"
        class="absolute top-full left-1/2 z-20 mt-2 w-72 origin-top -translate-x-1/2 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_8px_24px_-8px_rgb(0_0_0/0.18)] dark:border-zinc-800 dark:bg-zinc-950 dark:shadow-[0_8px_24px_-8px_rgb(0_0_0/0.6)]"
        data-save-panel
        :exit="{
          opacity: 0,
          y: -4,
          scale: 0.98,
          transition: { duration: 0.12 },
        }"
        :initial="{ opacity: 0, y: -6, scale: 0.97 }"
        :transition="reduceMotion ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }"
      >
        <motion.div
          :animate="{ height: contentHeight ?? 'auto' }"
          :initial="false"
          :transition="reduceMotion ? { duration: 0 } : { duration: 0.26, ease: EASE_OUT }"
        >
          <div ref="content">
            <SavePicker
              v-if="view === 'picking'"
              v-model:draft="draft"
              :collections="collections"
              :saved-to="savedTo"
              @create="create"
              @move="moveTo"
            />
            <div
              v-else
              aria-live="polite"
              class="flex h-12 items-center gap-2.5 pr-2 pl-3 text-sm"
            >
              <span v-if="view === 'removed' || !current" class="text-zinc-500 dark:text-zinc-400">
                Removed from saved
              </span>
              <template v-else>
                <span :class="cn('size-5 shrink-0 rounded-md', current.color)" />
                <span class="min-w-0 flex-1 truncate text-zinc-500 dark:text-zinc-400">
                  {{ moved ? 'Moved to ' : 'Saved to ' }}
                  <span class="relative inline-flex align-bottom">
                    <AnimatePresence :initial="false" mode="popLayout">
                      <motion.span
                        :key="current.id"
                        :animate="{ y: 0, opacity: 1 }"
                        class="font-medium text-zinc-900 dark:text-zinc-100"
                        :exit="{ y: -10, opacity: 0 }"
                        :initial="{ y: 10, opacity: 0 }"
                        :transition="swap"
                      >
                        {{ current.name }}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </span>
                <button
                  class="h-8 shrink-0 rounded-full px-3 font-medium text-xs text-zinc-900 transition-colors duration-150 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-900"
                  type="button"
                  @click="change"
                >
                  Change
                </button>
              </template>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  </div>
</template>
