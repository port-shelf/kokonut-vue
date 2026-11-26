<!--
  AI Diff Review: a coding agent's edits streaming in file by file, then reviewed per file with accept, reject and undo.
  Ported from Kokonut UI's ai-diff-review (https://kokonutui.com/docs/ai/ai-diff-review, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { FileChange, FileDecision } from '.'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { useDemoStream } from './demo'
import FileRow from './FileRow.vue'
import { countLines, focusWhenAttached, SWAP_IN, SWAP_OUT } from './utils'

export interface AiDiffReviewProps {
  /**
   * The agent's edits. When omitted, a demo edit streams in, file by file,
   * then waits for review.
   */
  files?: FileChange[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiDiffReviewProps>(), {
  files: undefined,
})

const emit = defineEmits<{
  /** Called when a file is accepted, rejected or put back to pending. */
  decision: [path: string, decision: FileDecision]
}>()

const root = useTemplateRef<HTMLDivElement>('root')
const demo = useDemoStream(() => props.files === undefined, root)
const files = computed(() => props.files ?? demo.files.value)
const writing = computed(() => props.files === undefined && demo.writing.value)
const decisions = ref<Record<string, FileDecision>>({})
const opened = ref<Record<string, boolean>>({})
// Accept all and Reject all leave with the review buttons; focus moves to
// Replay (demo) or the first file's Undo instead of dropping to the page.
let bulkFocus = false
let replayEl: HTMLElement | null = null

function replayRef(node: unknown): void {
  replayEl = node instanceof HTMLElement ? node : ((node as { $el?: HTMLElement } | null)?.$el ?? null)
}

function decide(path: string, decision: FileDecision): void {
  decisions.value = { ...decisions.value, [path]: decision }
  emit('decision', path, decision)
}
function decisionOf(path: string): FileDecision {
  return decisions.value[path] ?? 'pending'
}

const totals = computed(() => files.value.reduce(
  (sum, file) => {
    const { added, removed } = countLines(file.hunks)
    return { added: sum.added + added, removed: sum.removed + removed }
  },
  { added: 0, removed: 0 },
))
const pending = computed(() => files.value.filter(file => decisionOf(file.path) === 'pending'))
const accepted = computed(() => files.value.filter(file => decisionOf(file.path) === 'accepted').length)
const allDecided = computed(() => !writing.value && files.value.length > 0 && pending.value.length === 0)
// While streaming, only the file being written is open. When the demo
// finishes, the last file stays open rather than folding the card shut.
const writingPath = computed(() => writing.value ? files.value.at(-1)?.path : undefined)
const restingPath = computed(() => props.files === undefined ? files.value.at(-1)?.path : undefined)
function isOpen(path: string): boolean {
  return writingPath.value === undefined
    ? (opened.value[path] ?? path === restingPath.value)
    : path === writingPath.value
}
function decideAll(decision: FileDecision): void {
  bulkFocus = Boolean(root.value?.contains(document.activeElement))
  for (const file of pending.value) {
    decide(file.path, decision)
  }
}
watch(allDecided, (value) => {
  if (!(value && bulkFocus)) {
    return
  }
  bulkFocus = false
  const target = replayEl ?? root.value?.querySelector<HTMLButtonElement>('[data-undo]')
  if (target) {
    focusWhenAttached(target)
  }
}, { flush: 'post' })

const actions = computed<'review' | 'replay' | null>(() => {
  if (allDecided.value && props.files === undefined) {
    return 'replay'
  }
  if (!(writing.value || allDecided.value)) {
    return 'review'
  }
  return null
})

const title = computed(() => {
  if (writing.value) {
    return 'Editing files'
  }
  if (allDecided.value) {
    return `${accepted.value} of ${files.value.length} kept`
  }
  return `${files.value.length} ${files.value.length === 1 ? 'file' : 'files'} changed`
})

function toggle(path: string): void {
  opened.value = { ...opened.value, [path]: !isOpen(path) }
}
function replay(): void {
  // A replayed demo starts with a clean slate.
  decisions.value = {}
  opened.value = {}
  demo.replay()
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      ref="root"
      v-bind="$attrs"
      :class="cn('w-full max-w-lg', props.class)"
    >
      <div class="rounded-2xl bg-black/5 p-1.5 dark:bg-white/5">
        <div class="flex h-9 items-center gap-2 px-2.5">
          <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
          <output class="relative font-medium text-sm text-zinc-900 dark:text-zinc-100">
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.span
                :key="title"
                :animate="{ opacity: 1, filter: 'blur(0px)', transition: SWAP_IN }"
                class="inline-block whitespace-nowrap"
                :exit="{ opacity: 0, filter: 'blur(2px)', transition: SWAP_OUT }"
                :initial="{ opacity: 0, filter: 'blur(2px)' }"
              >
                {{ title }}
              </motion.span>
            </AnimatePresence>
          </output>
          <motion.span
            class="font-mono text-[11px] tabular-nums"
            layout="position"
            :transition="SWAP_IN"
          >
            <span class="text-emerald-700 dark:text-emerald-400">+{{ totals.added }}</span>{{ ' ' }}<span class="text-red-700 dark:text-red-400">−{{ totals.removed }}</span>
          </motion.span>
          <div class="relative ml-auto flex items-center">
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.div
                v-if="actions === 'review'"
                key="review"
                :animate="{ opacity: 1, filter: 'blur(0px)', transition: SWAP_IN }"
                class="flex items-center gap-1"
                :exit="{ opacity: 0, filter: 'blur(2px)', transition: SWAP_OUT }"
                :initial="{ opacity: 0, filter: 'blur(2px)' }"
              >
                <button
                  class="h-7 rounded-full px-3 text-xs text-zinc-600 outline-hidden transition-colors duration-150 hover:bg-black/5 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                  type="button"
                  @click="decideAll('rejected')"
                >
                  Reject all
                </button>
                <button
                  class="h-7 rounded-full bg-zinc-900 px-3 font-medium text-white text-xs shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400/60 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
                  type="button"
                  @click="decideAll('accepted')"
                >
                  Accept all
                </button>
              </motion.div>
              <motion.button
                v-else-if="actions === 'replay'"
                key="replay"
                :ref="replayRef"
                :animate="{ opacity: 1, filter: 'blur(0px)', transition: SWAP_IN }"
                class="h-7 rounded-full px-3 text-xs text-zinc-600 outline-hidden transition-colors duration-150 hover:bg-black/5 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                :exit="{ opacity: 0, filter: 'blur(2px)', transition: SWAP_OUT }"
                :initial="{ opacity: 0, filter: 'blur(2px)' }"
                type="button"
                @click="replay"
              >
                Replay
              </motion.button>
            </AnimatePresence>
          </div>
        </div>
        <ul class="rounded-xl bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10">
          <AnimatePresence :initial="false">
            <FileRow
              v-for="file in files"
              :key="`${demo.run.value}:${file.path}`"
              :decision="decisionOf(file.path)"
              :file="file"
              :open="isOpen(file.path)"
              :writing="file.path === writingPath"
              @decide="decision => decide(file.path, decision)"
              @toggle="toggle(file.path)"
            />
            <motion.li
              v-if="files.length === 0"
              key="waiting"
              :animate="{ height: 44, opacity: 1 }"
              class="flex items-center overflow-hidden px-3 text-sm text-zinc-500 dark:text-zinc-400"
              :exit="{ height: 0, opacity: 0 }"
              :initial="{ height: 0, opacity: 0 }"
              :style="{ height: '44px' }"
              :transition="SWAP_IN"
            >
              Waiting for edits…
            </motion.li>
          </AnimatePresence>
        </ul>
      </div>
    </div>
  </MotionConfig>
</template>
