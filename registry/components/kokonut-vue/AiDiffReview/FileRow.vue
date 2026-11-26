<script setup lang="ts">
import type { FileChange, FileDecision } from '.'
import { Check, ChevronRight, Undo2, X } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import ChangeBar from './ChangeBar.vue'
import Collapse from './Collapse.vue'
import Hunk from './Hunk.vue'
import { countLines, focusWhenAttached, ROW_HEIGHT, SWAP_IN, SWAP_OUT } from './utils'

const props = defineProps<{
  file: FileChange
  decision: FileDecision
  open: boolean
  writing: boolean
}>()

const emit = defineEmits<{
  toggle: []
  decide: [decision: FileDecision]
}>()

const reduceMotion = useReducedMotion()
const reduce = computed(() => Boolean(reduceMotion.value))
const diffId = useId()
const counts = computed(() => countLines(props.file.hunks))
const slash = computed(() => props.file.path.lastIndexOf('/'))
const dir = computed(() => props.file.path.slice(0, slash.value + 1))
const name = computed(() => props.file.path.slice(slash.value + 1))
const isOpen = computed(() => props.open && props.decision === 'pending')

// The pressed button unmounts with its group, so focus moves to the button
// that replaces it instead of dropping to the page.
let focusNext: 'undo' | 'accept' | null = null
function takeFocus(target: 'undo' | 'accept'): (node: unknown) => void {
  return (node) => {
    if (node instanceof HTMLButtonElement && focusNext === target) {
      focusNext = null
      focusWhenAttached(node)
    }
  }
}
function decideFrom(next: FileDecision): void {
  focusNext = next === 'pending' ? 'accept' : 'undo'
  emit('decide', next)
}
</script>

<template>
  <motion.li
    class="overflow-hidden border-zinc-100 border-t first:border-t-0 dark:border-white/5"
    :exit="{ height: 0, opacity: 0 }"
    :transition="reduce ? { duration: 0 } : SWAP_IN"
  >
    <motion.div
      :animate="{ height: ROW_HEIGHT, opacity: 1 }"
      class="group/row relative flex items-center gap-2 pr-1.5 pl-1"
      :initial="{ height: 0, opacity: 0 }"
      :style="{ height: `${ROW_HEIGHT}px` }"
      :transition="reduce ? { duration: 0 } : SWAP_IN"
    >
      <button
        :aria-controls="diffId"
        :aria-expanded="isOpen"
        class="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 disabled:cursor-default"
        :disabled="decision !== 'pending' || writing"
        type="button"
        @click="emit('toggle')"
      >
        <ChevronRight
          aria-hidden="true"
          :class="cn(
            'size-3.5 shrink-0 text-zinc-500 dark:text-zinc-400 transition-[rotate,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
            isOpen && 'rotate-90',
            decision !== 'pending' && 'opacity-0',
          )"
        />
        <span
          :class="cn(
            'min-w-0 truncate font-mono text-[13px] transition-colors duration-200',
            decision === 'rejected'
              && 'text-zinc-500 line-through decoration-zinc-300 dark:text-zinc-400 dark:decoration-zinc-600',
          )"
        >
          <span class="text-zinc-500 dark:text-zinc-400">{{ dir }}</span>
          <span
            :class="cn(
              decision !== 'rejected' && 'text-zinc-900 dark:text-zinc-100',
            )"
          >{{ name }}</span>
        </span>
        <span
          v-if="file.created"
          :class="cn(
            'shrink-0 rounded-full bg-emerald-500/10 px-1.5 text-[10px] text-emerald-700 leading-4 transition-opacity duration-200 dark:text-emerald-300',
            decision === 'rejected' && 'opacity-0',
          )"
        >
          new
        </span>
      </button>

      <AnimatePresence :initial="false" mode="popLayout">
        <motion.div
          v-if="decision === 'pending'"
          key="counts"
          :animate="{ opacity: 1, filter: 'blur(0px)', transition: SWAP_IN }"
          class="flex items-center gap-2"
          :exit="{ opacity: 0, filter: 'blur(2px)', transition: SWAP_OUT }"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
        >
          <span class="font-mono text-[11px] tabular-nums">
            <span class="text-emerald-700 dark:text-emerald-400">+{{ counts.added }}</span>{{ ' ' }}<span class="text-red-600 dark:text-red-400">−{{ counts.removed }}</span>
          </span>
          <ChangeBar :added="counts.added" :removed="counts.removed" />
          <!-- Kept in the layout while writing so the counts never jump. -->
          <span
            :class="cn(
              'flex items-center gap-0.5 transition-opacity duration-200',
              writing && 'opacity-0',
            )"
            :inert="writing ? true : undefined"
          >
            <button
              :aria-label="`Reject ${file.path}`"
              class="flex size-7 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 outline-hidden transition-colors duration-150 hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:bg-red-100 dark:hover:bg-red-500/10 dark:hover:text-red-400"
              type="button"
              @click="decideFrom('rejected')"
            >
              <X aria-hidden="true" class="size-3.5" />
            </button>
            <button
              :ref="takeFocus('accept')"
              :aria-label="`Accept ${file.path}`"
              class="flex size-7 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 outline-hidden transition-colors duration-150 hover:bg-emerald-50 hover:text-emerald-600 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:bg-emerald-100 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-400"
              type="button"
              @click="decideFrom('accepted')"
            >
              <Check aria-hidden="true" class="size-3.5" />
            </button>
          </span>
        </motion.div>
        <motion.div
          v-else
          key="decided"
          :animate="{ opacity: 1, filter: 'blur(0px)', transition: SWAP_IN }"
          class="flex items-center gap-1.5"
          :exit="{ opacity: 0, filter: 'blur(2px)', transition: SWAP_OUT }"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
        >
          <span
            :class="cn(
              'text-xs',
              decision === 'accepted'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-zinc-500 dark:text-zinc-400',
            )"
          >
            {{ decision === 'accepted' ? 'Accepted' : 'Reverted' }}
          </span>
          <button
            :ref="takeFocus('undo')"
            :aria-label="`Undo for ${file.path}`"
            class="flex size-7 items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 outline-hidden transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-200"
            data-undo=""
            type="button"
            @click="decideFrom('pending')"
          >
            <Undo2 aria-hidden="true" class="size-3.5" />
          </button>
        </motion.div>
      </AnimatePresence>
    </motion.div>

    <Collapse :id="diffId" :open="isOpen" :reduce="reduce">
      <div class="px-2 pb-2">
        <div class="overflow-x-auto rounded-lg bg-zinc-50 ring-1 ring-black/5 ring-inset dark:bg-white/[0.03] dark:ring-white/10">
          <Hunk v-for="hunk in file.hunks" :key="hunk.start" :hunk="hunk" />
        </div>
      </div>
    </Collapse>
  </motion.li>
</template>
