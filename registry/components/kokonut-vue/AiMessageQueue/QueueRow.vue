<!--
  One queued message: a drag handle, its place in line, the text (or an input while it is edited) and its actions.
  Ported from the QueueRow helper in Kokonut UI's ai-message-queue (https://kokonutui.com/docs/ai/ai-message-queue, MIT).
-->
<script setup lang="ts">
import type { QueuedMessage } from '.'
import { ArrowUp, GripVertical, Pencil, X } from '@lucide/vue'
import { motion, ReorderItem, useDragControls } from 'motion-v'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** The queued message. */
  message: QueuedMessage
  /** Its place in line, from 0. */
  index: number
  /** The next one to go in. It shows how far the current run is. */
  next: boolean
  /** How far the current run is, 0 to 1. */
  progress: number
}>()

const emit = defineEmits<{
  /** Called with the new text when an edit is saved. */
  edit: [text: string]
  /** Called with -1 (up) or 1 (down) from the keyboard. */
  move: [by: number]
  /** Called when Remove is pressed. */
  remove: []
  /** Called when Send now is pressed. */
  sendNow: []
}>()

const controls = useDragControls()
const editing = ref(false)
const value = ref(props.message.text)
const inputEl = useTemplateRef<HTMLInputElement>('input')
const editEl = useTemplateRef<HTMLButtonElement>('edit')
/** Set once an edit ends, so the blur that follows can't save it again. */
let finished = false

// v-model writes the input's value in its own post-render hook, so wait for it before selecting.
watch(editing, async (on) => {
  if (on) {
    finished = false
    await nextTick()
    inputEl.value?.focus()
    inputEl.value?.select()
  }
}, { flush: 'post' })

/** Ends the edit. Escape passes `save: false`; keyboard exits refocus Edit. */
function finish(save: boolean, refocus: boolean): void {
  if (finished) {
    return
  }
  finished = true
  const text = value.value.trim()
  if (save && text) {
    emit('edit', text)
  }
  else {
    value.value = props.message.text
  }
  editing.value = false
  if (refocus) {
    editEl.value?.focus()
  }
}

function onInputKeyDown(event: KeyboardEvent): void {
  if (event.isComposing) {
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    finish(true, true)
  }
  else if (event.key === 'Escape') {
    event.preventDefault()
    finish(false, true)
  }
}

function onHandleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault()
    emit('move', event.key === 'ArrowUp' ? -1 : 1)
  }
}

// motion-v's Reorder.Item has its own keyboard grab on the row. Upstream's row has none, so keep keys that land on the row itself out of it.
function onRowKeyDown(event: KeyboardEvent): void {
  if (event.target === event.currentTarget && (event.key === ' ' || event.key.startsWith('Arrow') || event.key === 'Escape')) {
    event.preventDefault()
  }
}

const icon
  = 'flex size-6 shrink-0 items-center justify-center rounded-full text-zinc-500 outline-hidden transition-colors duration-100 hover:bg-zinc-900/[0.06] hover:text-zinc-800 focus-visible:bg-zinc-900/[0.06] focus-visible:ring-2 focus-visible:ring-zinc-500 active:bg-zinc-900/[0.1] dark:active:bg-white/15 focus-visible:text-zinc-800 dark:text-zinc-500 dark:focus-visible:bg-white/10 dark:focus-visible:ring-zinc-400 dark:focus-visible:text-zinc-100 dark:hover:bg-white/10 dark:hover:text-zinc-100'

const handleLabel = computed(() => `Move "${props.message.text}". Use the arrow keys to reorder`)
</script>

<template>
  <ReorderItem
    :animate="{ opacity: 1, y: 0 }"
    class="group/row relative flex h-8 items-center gap-1 overflow-hidden rounded-xl bg-white pr-1 pl-0.5 ring-1 ring-black/[0.05] dark:bg-zinc-900 dark:ring-white/[0.06]"
    :drag-controls="controls"
    :drag-listener="false"
    :exit="{ opacity: 0, y: -6, transition: { duration: 0.15 } }"
    :initial="{ opacity: 0, y: 8 }"
    :tab-index="-1"
    :transition="{ duration: 0.22, ease: EASE_OUT }"
    :value="message"
    :while-drag="{
      boxShadow: '0 8px 20px -8px rgb(0 0 0 / 0.25)',
      zIndex: 10,
    }"
    @keydown="onRowKeyDown"
  >
    <button
      :aria-label="handleLabel"
      :class="cn(icon, 'cursor-grab touch-none active:cursor-grabbing')"
      type="button"
      @keydown="onHandleKeyDown"
      @pointerdown="(event: PointerEvent) => controls.start(event)"
    >
      <GripVertical class="size-3.5" />
    </button>
    <motion.span
      v-if="next"
      :animate="{ scaleX: progress, opacity: progress > 0 ? 1 : 0 }"
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-blue-500/70 dark:bg-blue-400/70"
      :initial="false"
      :transition="{ duration: 0.4, ease: EASE_OUT }"
    />
    <span class="w-3.5 shrink-0 text-center text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
      {{ index + 1 }}
    </span>
    <input
      v-if="editing"
      ref="input"
      v-model="value"
      aria-label="Edit queued message"
      class="h-6 min-w-0 flex-1 rounded-md bg-zinc-100 px-1.5 text-[12px] text-zinc-900 outline-hidden dark:bg-zinc-800 dark:text-zinc-100 [@media(pointer:coarse)]:text-base"
      @blur="finish(true, false)"
      @keydown="onInputKeyDown"
    >
    <p
      v-else
      class="min-w-0 flex-1 truncate px-1.5 text-[12px] text-zinc-700 dark:text-zinc-200"
    >
      {{ message.text }}
    </p>
    <div class="flex shrink-0 items-center opacity-100 transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-within:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100">
      <button
        ref="edit"
        aria-label="Edit"
        :class="icon"
        type="button"
        @click="editing = true"
      >
        <Pencil class="size-3" />
      </button>
      <button
        aria-label="Send now"
        :class="icon"
        title="Stop the agent and send this now"
        type="button"
        @click="emit('sendNow')"
      >
        <ArrowUp class="size-3.5" />
      </button>
      <button
        aria-label="Remove from queue"
        :class="icon"
        type="button"
        @click="emit('remove')"
      >
        <X class="size-3.5" />
      </button>
    </div>
  </ReorderItem>
</template>
