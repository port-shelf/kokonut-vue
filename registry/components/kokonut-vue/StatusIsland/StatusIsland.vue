<!--
  Status Island: a pill that reports background work. It reshapes itself as tasks change and opens into a list of everything in flight on hover, focus or tap.
  Ported from Kokonut UI's status-island (https://kokonutui.com/docs/navigation/status-island, MIT).
-->
<script setup lang="ts">
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { IslandTask, IslandTaskStatus } from '.'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { describe, MAX_PEEK, MORPH, SWAP } from './island'
import TaskIcon from './TaskIcon.vue'
import TaskRow from './TaskRow.vue'
import TaskTrailing from './TaskTrailing.vue'

export interface StatusIslandProps {
  /** Oldest first; the newest task is the one the island shows. */
  tasks?: IslandTask[]
  /**
   * Called when a finished task has been on screen for `dismissAfter`.
   * Without it, finished tasks stay. `@dismiss` works too.
   */
  onDismiss?: (id: string) => void
  /** Milliseconds a done task stays. Paused while the island is open. */
  dismissAfter?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<StatusIslandProps>(), {
  tasks: () => [],
  onDismiss: undefined,
  dismissAfter: 4000,
})

const open = ref(false)
const announcement = ref('')
const doneAt = new Map<string, number>()
const lastStatus = new Map<string, IslandTaskStatus>()
const expanded = computed(() => open.value && props.tasks.length > 0)

// When the last task leaves, the island fades out showing what it had on
// screen (React's AnimatePresence keeps the last rendered element for that).
// Without this snapshot the leaving subtree would re-render with no task.
const view = computed<{ tasks: IslandTask[], expanded: boolean }>(previous => props.tasks.length > 0
  ? { tasks: [...props.tasks], expanded: expanded.value }
  : (previous ?? { tasks: [], expanded: false }))
const current = computed(() => view.value.tasks.at(-1))
const behind = computed(() => Math.max(Math.min(view.value.tasks.length - 1, MAX_PEEK), 0))

const islandRef = useTemplateRef<ComponentPublicInstance>('island')
const pillRef = useTemplateRef<HTMLButtonElement>('pill')
const listRef = useTemplateRef<ComponentPublicInstance>('list')
// The pill and the list swap places, so whichever held keyboard focus
// hands it to the other instead of dropping it on the page.
let focusList = false
let focusPill = false
let skipOpen = false

function islandEl(): HTMLElement | null {
  return (islandRef.value?.$el as HTMLElement | undefined) ?? null
}

watch(expanded, (isExpanded) => {
  if (isExpanded && focusList) {
    focusList = false
    const list = listRef.value?.$el as HTMLElement | undefined
    list?.focus({ preventScroll: true })
  }
  else if (!isExpanded && focusPill) {
    focusPill = false
    skipOpen = true
    pillRef.value?.focus({ preventScroll: true })
  }
}, { flush: 'post' })

// A tap anywhere else closes the list on touch screens.
watch(expanded, (isExpanded, _previous, onCleanup) => {
  if (!isExpanded)
    return
  const close = (event: PointerEvent): void => {
    if (!islandEl()?.contains(event.target as Node))
      open.value = false
  }
  document.addEventListener('pointerdown', close)
  onCleanup(() => document.removeEventListener('pointerdown', close))
}, { flush: 'post', immediate: true })

// Announce new tasks and status changes, not every progress tick.
watch(() => props.tasks, (tasks) => {
  for (const task of tasks) {
    if (lastStatus.get(task.id) !== task.status) {
      lastStatus.set(task.id, task.status)
      announcement.value = describe(task)
    }
  }
  const ids = new Set(tasks.map(task => task.id))
  for (const id of lastStatus.keys()) {
    if (!ids.has(id)) {
      lastStatus.delete(id)
      doneAt.delete(id)
    }
  }
}, { flush: 'post', immediate: true, deep: true })

// Finished tasks leave on their own, but never while someone is reading.
watch([() => props.tasks, expanded, () => props.onDismiss, () => props.dismissAfter], (_value, _previous, onCleanup) => {
  const { onDismiss } = props
  if (typeof window === 'undefined' || !onDismiss || expanded.value)
    return
  const now = Date.now()
  const timers: number[] = []
  for (const task of props.tasks) {
    if (task.status !== 'done')
      continue
    const since = doneAt.get(task.id) ?? now
    doneAt.set(task.id, since)
    const left = Math.max(0, props.dismissAfter - (now - since))
    timers.push(window.setTimeout(onDismiss, left, task.id))
  }
  onCleanup(() => {
    for (const timer of timers)
      window.clearTimeout(timer)
  })
}, { flush: 'post', immediate: true, deep: true })

// Reading restarts the clock, so a task doesn't vanish as the pointer leaves.
watch(expanded, (isExpanded) => {
  if (isExpanded) {
    const now = Date.now()
    for (const id of doneAt.keys())
      doneAt.set(id, now)
  }
}, { flush: 'post' })

function handlePointerEnter(event: PointerEvent): void {
  if (event.pointerType === 'mouse')
    open.value = true
}

function handlePointerLeave(event: PointerEvent): void {
  if (event.pointerType === 'mouse')
    open.value = false
}

// Removing the focused element (the pill when the list opens, a button that
// was just pressed) fires focusout here but not in React, so a blur that
// comes from an element that is gone a moment later is not the focus leaving.
function handleBlur(event: FocusEvent): void {
  const target = event.target as Node
  if ((event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null))
    return
  queueMicrotask(() => {
    if (target.isConnected)
      open.value = false
  })
}

function handleFocus(event: FocusEvent): void {
  if (skipOpen) {
    skipOpen = false
    return
  }
  if ((event.target as Node) === pillRef.value)
    focusList = true
  open.value = true
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    focusPill = Boolean(islandEl()?.contains(document.activeElement))
    open.value = false
  }
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div :class="cn('relative flex flex-col items-center', props.class)">
      <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
      <output aria-live="polite" class="sr-only">{{ announcement }}</output>
      <AnimatePresence>
        <motion.div
          v-if="props.tasks.length > 0 && current"
          key="island"
          :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
          class="relative"
          :exit="{ opacity: 0, y: 8, filter: 'blur(4px)' }"
          :initial="{ opacity: 0, y: 8, filter: 'blur(4px)' }"
          :transition="SWAP"
        >
          <!-- Tasks waiting behind the current one peek out above it. -->
          <motion.div
            v-for="i in behind"
            :key="i"
            :animate="{
              opacity: view.expanded ? 0 : 1 - i * 0.3,
              y: view.expanded ? 0 : -i * 5,
              scale: 1 - i * 0.06,
            }"
            aria-hidden="true"
            class="absolute inset-0 rounded-[20px] bg-zinc-800 ring-1 ring-white/5 dark:bg-zinc-800 dark:ring-white/70"
            :initial="false"
            :style="{ zIndex: -i }"
            :transition="MORPH"
          />
          <motion.div
            ref="island"
            class="relative overflow-hidden bg-zinc-950 text-white shadow-black/20 shadow-lg ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10"
            layout
            :style="{ borderRadius: 20 }"
            :transition="MORPH"
            @focusin="handleFocus"
            @focusout="handleBlur"
            @keydown="handleKeyDown"
            @pointerenter="handlePointerEnter"
            @pointerleave="handlePointerLeave"
          >
            <motion.ul
              v-if="view.expanded"
              key="list"
              ref="list"
              :animate="{ opacity: 1, filter: 'blur(0px)' }"
              aria-label="Tasks"
              class="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3.5 px-4 py-3.5 outline-none"
              :initial="{ opacity: 0, filter: 'blur(4px)' }"
              layout="position"
              tabindex="-1"
              :transition="{ ...SWAP, delay: 0.05 }"
            >
              <li v-for="task in view.tasks" :key="task.id">
                <TaskRow :task="task" />
              </li>
            </motion.ul>
            <button
              v-else
              ref="pill"
              :aria-expanded="false"
              :aria-label="`${describe(current)}. ${view.tasks.length} ${view.tasks.length === 1 ? 'task' : 'tasks'}, show all`"
              class="flex h-10 max-w-[calc(100vw-2rem)] items-center px-4 text-left focus-visible:outline-none"
              type="button"
              @click="open = true"
            >
              <AnimatePresence :initial="false" mode="popLayout">
                <motion.div
                  :key="`${current.id}-${current.status}`"
                  :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
                  class="min-w-0"
                  :exit="{ opacity: 0, y: -6, filter: 'blur(4px)' }"
                  :initial="{ opacity: 0, y: 6, filter: 'blur(4px)' }"
                  layout="position"
                  :transition="SWAP"
                >
                  <div class="flex min-w-48 items-center gap-2.5">
                    <TaskIcon :task="current" />
                    <span class="min-w-0 flex-1 truncate text-[13px] leading-4">
                      {{ current.label }}<span v-if="current.detail" class="text-white/50">{{ ` · ${current.detail}` }}</span>
                    </span>
                    <span class="pl-3">
                      <TaskTrailing inert :task="current" />
                    </span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  </MotionConfig>
</template>
