<!--
  AI Conversation Branches: a chat where editing a message starts a new branch. A small tree beside it shows every version, and you can jump between them.
  Ported from Kokonut UI's ai-branches (https://kokonutui.com/docs/ai/ai-branches, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { BranchControl, BranchMessage, BranchReply, BranchTree } from '.'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_MESSAGES } from './defaults'
import MessageView from './MessageView.vue'
import Rail from './Rail.vue'
import {
  buildTree,
  demoReply,
  EASE_OUT,
  flatten,
  historyOf,
  layout,
  PAD,
  pathOf,
  readReply,
  reasonOf,
  ROOT,
  ROW,
  WORD_GAP,
  wordsFor,
} from './utils'

export interface AiBranchesProps {
  title?: string
  /** Every message on every branch, read once on mount. Siblings form a fork. */
  messages?: BranchMessage[]
  /**
   * Writes the reply to an edited message. It gets the edit and the messages
   * above it on that branch, and returns the reply, a Promise of it, or a
   * stream of deltas (like the AI SDK's `textStream`). Throw and the reply
   * shows the error's message. Demo text when omitted.
   */
  reply?: (
    prompt: string,
    history: BranchMessage[],
    signal: AbortSignal,
  ) => BranchReply
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiBranchesProps>(), {
  title: 'Trip planning',
  messages: () => DEMO_MESSAGES,
  reply: undefined,
})

const emit = defineEmits<{
  /** Every message on every branch, once a new branch's reply is in. */
  change: [messages: BranchMessage[]]
}>()

const reduceMotion = useReducedMotion()
const tree = shallowRef<BranchTree>(buildTree(props.messages))
const picked = shallowRef<Record<string, number>>({})
const dir = ref(1)
const hover = ref<string | null>(null)
const editing = ref<string | null>(null)
const writing = shallowRef<{ id: string, words: number } | null>(null)
// Switching version or sending an edit swaps the message, and the button
// pressed goes with it. The control to focus in its replacement:
const refocus = shallowRef<{ id: string, control: BranchControl } | null>(null)
const scrollEl = useTemplateRef<HTMLDivElement>('scroll')
let count = 0
// A reply still arriving from your model, shown with a caret.
const answering = ref<string | null>(null)
let abort: AbortController | undefined
// Counts replies that finished, so the app hears about the new tree.
const settled = ref(0)
watch(settled, () => {
  if (settled.value > 0) {
    emit('change', flatten(tree.value))
  }
}, { flush: 'post' })
onBeforeUnmount(() => abort?.abort())

const path = computed(() => pathOf(tree.value, picked.value))
const map = computed(() => layout(tree.value))
const leaves = computed(() => Object.values(tree.value).filter(
  n => n.children.length === 0 && n.id !== ROOT,
).length)

// Stream an edited branch's reply in, a word at a time.
watch([writing, tree, reduceMotion], (_value, _old, onCleanup) => {
  const current = writing.value
  if (!current) {
    return
  }
  const total = tree.value[current.id].text.split(WORD_GAP).length
  if (reduceMotion.value || current.words >= total) {
    writing.value = null
    return
  }
  const id = setTimeout(
    () => {
      writing.value = { ...current, words: current.words + 2 }
    },
    45,
  )
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

// Keep the newest message in view while a reply streams.
const answerText = computed(() => answering.value ? tree.value[answering.value]?.text : undefined)
watch([writing, answerText], () => {
  if (writing.value || answerText.value !== undefined) {
    const el = scrollEl.value
    el?.scrollTo({ top: el.scrollHeight })
  }
}, { flush: 'post' })

/** Point every fork above `id` at it, so the chat shows that branch. */
async function show(id: string, by?: number, control?: BranchControl): Promise<void> {
  const lane = (n?: string): number => (n ? (map.value.pos[n]?.lane ?? 0) : 0)
  dir.value = by ?? (lane(id) >= lane(path.value.at(-1)) ? 1 : -1)
  // The message that leaves slides away the way `dir` says, so let that land
  // before it is replaced.
  await nextTick()
  const next = { ...picked.value }
  let child = id
  let parent = tree.value[id].parent
  while (parent) {
    next[parent] = tree.value[parent].children.indexOf(child)
    child = parent
    parent = tree.value[parent].parent
  }
  picked.value = next
  if (control) {
    refocus.value = { id, control }
  }
}

function step(id: string, by: number): void {
  const parent = tree.value[id].parent ?? ROOT
  const siblings = tree.value[parent].children
  const next = siblings[siblings.indexOf(id) + by]
  if (next) {
    void show(next, by, by < 0 ? 'prev' : 'next')
  }
}

async function submitEdit(id: string, text: string): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed || trimmed === tree.value[id].text) {
    editing.value = null
    return
  }
  count += 1
  const user = `edit-${count}`
  const answer = `${user}-reply`
  const parent = tree.value[id].parent ?? ROOT
  abort?.abort()
  const controller = new AbortController()
  abort = controller
  const result = props.reply
    ? props.reply(trimmed, historyOf(tree.value, id), controller.signal)
    : demoReply(trimmed)
  const sync = typeof result === 'string'
  const forks = tree.value[parent].children.length
  dir.value = 1
  // The old message slides away to the left, so let `dir` land first.
  await nextTick()
  editing.value = null
  const t = tree.value
  tree.value = {
    ...t,
    [parent]: { ...t[parent], children: [...t[parent].children, user] },
    [user]: {
      id: user,
      role: 'user',
      text: trimmed,
      parent,
      children: [answer],
    },
    [answer]: {
      id: answer,
      role: 'assistant',
      text: sync ? result : '',
      parent: user,
      children: [],
    },
  }
  picked.value = { ...picked.value, [parent]: forks }
  refocus.value = { id: user, control: 'edit' }
  if (sync) {
    writing.value = { id: answer, words: 0 }
    settled.value += 1
    return
  }
  const write = (value: string, error?: boolean): void => {
    tree.value = { ...tree.value, [answer]: { ...tree.value[answer], text: value, error } }
  }
  answering.value = answer
  readReply(result, write)
    .then(
      () => {
        settled.value += 1
      },
      (e: unknown) => {
        if (!controller.signal.aborted) {
          write(reasonOf(e), true)
        }
      },
    )
    .finally(() => {
      if (answering.value === answer) {
        answering.value = null
      }
    })
}

const slide = {
  from: (d: number) => ({ opacity: 0, x: d * 18 }),
  in: { opacity: 1, x: 0 },
  out: (d: number) => ({ opacity: 0, x: d * -18 }),
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        'flex h-[460px] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
        props.class,
      )"
      :data-state="answering || writing ? 'streaming' : 'idle'"
    >
      <header class="flex items-center justify-between border-black/[0.06] border-b px-4 py-3 dark:border-white/[0.08]">
        <h2 class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
          {{ title }}
        </h2>
        <p class="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
          {{ `${leaves} ${leaves === 1 ? 'branch' : 'branches'}` }}
        </p>
      </header>

      <div class="relative flex min-h-0 flex-1">
        <div
          ref="scroll"
          class="min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
        >
          <ol class="space-y-4">
            <AnimatePresence :custom="dir" :initial="false" mode="popLayout">
              <motion.li
                v-for="id in path"
                :key="id"
                animate="in"
                :custom="dir"
                exit="out"
                initial="from"
                :transition="{ duration: 0.28, ease: EASE_OUT }"
                :variants="slide"
                @pointerenter="hover = id"
                @pointerleave="hover = null"
              >
                <MessageView
                  :editing="editing === id"
                  :focus="refocus?.id === id ? refocus.control : undefined"
                  :lit="hover === id"
                  :node="tree[id]"
                  :siblings="tree[tree[id].parent ?? ROOT].children"
                  :words="wordsFor(id, writing, answering)"
                  @cancel="editing = null"
                  @edit="editing = id"
                  @focused="refocus = null"
                  @step="(by: number) => step(id, by)"
                  @submit="(value: string) => submitEdit(id, value)"
                />
              </motion.li>
            </AnimatePresence>
          </ol>
        </div>

        <AnimatePresence>
          <motion.p
            v-if="hover && !path.includes(hover) && tree[hover]"
            :key="hover"
            :animate="{ opacity: 1, x: 0 }"
            class="pointer-events-none absolute right-[84px] z-10 line-clamp-3 w-52 rounded-lg bg-white px-3 py-2 text-[12px] text-zinc-600 leading-snug shadow-[0_8px_24px_-10px_rgb(0_0_0/0.3)] ring-1 ring-black/[0.08] sm:right-[100px] dark:bg-zinc-800 dark:text-zinc-300 dark:ring-white/10"
            :exit="{ opacity: 0, transition: { duration: 0.1 } }"
            :initial="{ opacity: 0, x: 4 }"
            :style="{ top: `${PAD + (map.pos[hover]?.row ?? 0) * ROW - 6}px` }"
            :transition="{ duration: 0.15, ease: EASE_OUT }"
          >
            <span class="mb-0.5 block font-medium text-[11px] text-zinc-900 dark:text-zinc-100">
              {{ tree[hover].role === 'user' ? 'You asked' : 'Reply' }}
            </span>
            {{ tree[hover].text }}
          </motion.p>
        </AnimatePresence>
        <Rail
          :hover="hover"
          :map="map"
          :path="path"
          :tree="tree"
          @highlight="(id: string | null) => hover = id"
          @pick="(id: string) => show(id)"
        />
      </div>
    </div>
  </MotionConfig>
</template>
