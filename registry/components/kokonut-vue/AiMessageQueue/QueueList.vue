<!--
  The queue above the composer: a header with Clear (and Resume when paused) and the rows, which can be dragged into a new order.
  Ported from the QueueList helper in Kokonut UI's ai-message-queue (https://kokonutui.com/docs/ai/ai-message-queue, MIT).
-->
<script setup lang="ts">
import type { QueuedMessage } from '.'
import { Play } from '@lucide/vue'
import { AnimatePresence, motion, ReorderGroup } from 'motion-v'
import { nextTick } from 'vue'
import QueueRow from './QueueRow.vue'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** The messages waiting, in the order they go in. */
  queue: QueuedMessage[]
  /** The queue is held, and shows Resume. */
  paused: boolean
  /** How far the current run is, 0 to 1. The next row in line shows it. */
  progress: number
}>()

const emit = defineEmits<{
  /** Called when Clear is pressed. */
  clear: []
  /** Called with the id and the new text when an edit is saved. */
  edit: [id: string, text: string]
  /** Called with the text and its new place (from 1) when the keyboard moves a row. */
  moved: [text: string, position: number]
  /** Called with the id when Remove is pressed. */
  remove: [id: string]
  /** Called with the whole queue in its new order. */
  reorder: [queue: QueuedMessage[]]
  /** Called when Resume is pressed. */
  resume: []
  /** Called with the message when Send now is pressed. */
  sendNow: [message: QueuedMessage]
}>()

function move(index: number, by: number): void {
  const to = index + by
  if (to < 0 || to >= props.queue.length) {
    return
  }
  const next = [...props.queue]
  const [item] = next.splice(index, 1)
  next.splice(to, 0, item)
  const handle = document.activeElement as HTMLElement | null
  emit('reorder', next)
  emit('moved', item.text, to + 1)
  // Vue moves the row's element to reorder it, and a moved element drops focus. Give it back to the handle.
  void nextTick(() => {
    if (handle && handle.isConnected && document.activeElement !== handle) {
      handle.focus({ preventScroll: true })
    }
  })
}
</script>

<template>
  <AnimatePresence :initial="false">
    <motion.div
      v-if="queue.length > 0"
      :animate="{ height: 'auto', opacity: 1 }"
      class="overflow-hidden"
      :exit="{ height: 0, opacity: 0 }"
      :initial="{ height: 0, opacity: 0 }"
      :transition="{ duration: 0.25, ease: EASE_OUT }"
    >
      <div class="border-black/[0.06] border-b px-1.5 pt-1.5 pb-1 dark:border-white/[0.08]">
        <div class="flex h-6 items-center gap-2 px-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          <span>
            {{ paused ? 'Queue paused' : 'Queued' }}<span class="ml-1 tabular-nums">{{ queue.length }}</span>
          </span>
          <button
            v-if="paused"
            class="flex items-center gap-1 rounded-full px-1 font-medium text-zinc-800 outline-hidden transition-colors duration-100 hover:bg-zinc-900/[0.06] focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-100 dark:hover:bg-white/10 dark:focus-visible:ring-zinc-400"
            type="button"
            @click="emit('resume')"
          >
            <Play aria-hidden="true" class="size-2.5 fill-current" />
            Resume
          </button>
          <button
            class="ml-auto rounded-full px-1 outline-hidden transition-colors duration-100 hover:bg-zinc-900/[0.06] hover:text-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:hover:bg-white/10 dark:hover:text-zinc-100 dark:focus-visible:ring-zinc-400"
            type="button"
            @click="emit('clear')"
          >
            Clear
          </button>
        </div>
        <ReorderGroup
          axis="y"
          class="space-y-0.5"
          :values="queue"
          @update:values="(next: QueuedMessage[]) => emit('reorder', next)"
        >
          <AnimatePresence :initial="false">
            <QueueRow
              v-for="(message, index) in queue"
              :key="message.id"
              :index="index"
              :message="message"
              :next="index === 0"
              :progress="paused ? 0 : progress"
              @edit="(text: string) => emit('edit', message.id, text)"
              @move="(by: number) => move(index, by)"
              @remove="emit('remove', message.id)"
              @send-now="emit('sendNow', message)"
            />
          </AnimatePresence>
        </ReorderGroup>
      </div>
    </motion.div>
  </AnimatePresence>
</template>
