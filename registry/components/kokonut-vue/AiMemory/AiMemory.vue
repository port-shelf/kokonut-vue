<!--
  AI Memory: an assistant that saves what it learns about you into a memory list. New facts replace the ones they contradict, and you can edit or forget any of them.
  Ported from Kokonut UI's ai-memory (https://kokonutui.com/docs/ai/ai-memory, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { MemoryChange, MemoryItem } from '.'
import type { ChatMessage, Row } from './utils'
import { ArrowUp, Bookmark } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion-v'
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_GREETING, DEMO_MEMORIES, DEMO_SUGGESTIONS, GROUPS } from './defaults'
import MemoryRow from './MemoryRow.vue'
import MemorySwitch from './MemorySwitch.vue'
import Thinking from './Thinking.vue'
import { demoRemember, EASE_OUT, focusWhenAttached, reasonOf, toItem, uid, WORDS } from './utils'

export interface AiMemoryProps {
  title?: string
  /** What the assistant opens with. */
  greeting?: string
  /** Your saved memories, read once on mount. */
  initialMemories?: MemoryItem[]
  /** Messages offered as one-tap replies. */
  suggestions?: string[]
  /**
   * Answers a message and decides what to remember, from the memories in
   * the panel. Return the change or a Promise of it; the assistant shows it
   * thinking until it resolves. Throw and the reply shows the error's
   * message. Demo when omitted.
   */
  remember?: (
    text: string,
    memories: MemoryItem[],
  ) => MemoryChange | Promise<MemoryChange>
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiMemoryProps>(), {
  title: 'Assistant',
  greeting: DEMO_GREETING,
  initialMemories: () => DEMO_MEMORIES,
  suggestions: () => DEMO_SUGGESTIONS,
  remember: undefined,
})

const emit = defineEmits<{
  /** A memory was saved. With `replaced`, it took that one's place. */
  save: [memory: MemoryItem, replaced?: MemoryItem]
  /** A memory was edited by hand. */
  edit: [memory: MemoryItem]
  /** A memory was forgotten, once its Undo has passed. */
  forget: [memory: MemoryItem]
}>()

const reduceMotion = useReducedMotion()
const rows = shallowRef<Row[]>(
  props.initialMemories.map(m => ({ ...m, state: 'live' as const })),
)
const messages = shallowRef<ChatMessage[]>([
  { id: 'a-0', role: 'assistant', text: props.greeting },
])
const used = ref<string[]>([])
const draft = ref('')
const shown = ref(Number.POSITIVE_INFINITY)
const pending = shallowRef<MemoryChange | null>(null)
const enabled = ref(true)
const flash = ref<string | null>(null)
const undo = shallowRef<{ row: Row, index: number } | null>(null)
const incoming = shallowRef<{ row: Row, after: string } | null>(null)
const thinking = ref(false)
const threadEl = useTemplateRef<HTMLDivElement>('thread')
const memoryEl = useTemplateRef<HTMLElement>('memory')
const undoEl = useTemplateRef<HTMLElement>('undo-bar')

// Forget and Undo each take away the button that was pressed; focus moves
// to the button that replaces it.
let focusNext: 'undo' | { row: string } | null = null
// React runs this after every render. The root here is MotionConfig, which renders the slot, so this component's own render never reruns; watch what the panel shows instead.
watch([rows, undo], () => {
  const target = focusNext
  if (!target) {
    return
  }
  focusNext = null
  if (target === 'undo') {
    focusWhenAttached(() => undoEl.value?.querySelector<HTMLElement>('button'))
  }
  else {
    focusWhenAttached(() =>
      memoryEl.value?.querySelector<HTMLElement>(`[data-memory="${CSS.escape(target.row)}"] button`),
    )
  }
}, { flush: 'post' })
function hadFocus(): boolean {
  return Boolean(memoryEl.value?.contains(document.activeElement))
}

const last = computed(() => messages.value.at(-1))
const words = computed(() =>
  last.value?.role === 'assistant' ? (last.value.text.match(WORDS) ?? []) : [],
)
const streaming = computed(() => last.value?.role === 'assistant' && shown.value < words.value.length)
/** A reply is on its way or still landing, so sending waits. */
const busy = computed(() => thinking.value || streaming.value || Boolean(pending.value) || Boolean(incoming.value))

// Stream the reply, then save what it learned.
watch([last, pending, shown, words, reduceMotion, enabled, rows], (_value, _old, onCleanup) => {
  const message = last.value
  const change = pending.value
  if (!(message?.role === 'assistant' && change)) {
    return
  }
  if (shown.value < words.value.length && !reduceMotion.value) {
    const id = setTimeout(() => {
      shown.value += 1
    }, 45)
    onCleanup(() => clearTimeout(id))
    return
  }
  pending.value = null
  shown.value = Number.POSITIVE_INFINITY
  if (!(change.memory && enabled.value)) {
    return
  }
  const { text, group, replaces } = change.memory
  const id = uid('mem')
  const old = rows.value.find(r => r.id === replaces && r.state === 'live')
  const next: Row = { id, text, group, saved: 'Today', state: 'new' }
  if (old) {
    // Strike the old fact first; the new one slides in under it.
    rows.value = rows.value.map(r => (r.id === old.id ? { ...r, state: 'replaced' as const } : r))
    incoming.value = { row: next, after: old.id }
  }
  else {
    rows.value = [...rows.value, next]
  }
  messages.value = messages.value.map(m =>
    m.id === message.id
      ? { ...m, saved: id, savedText: text, replaced: old?.text }
      : m,
  )
  emit('save', toItem(next), old && toItem(old))
}, { flush: 'post' })

// The replacement lands once the strike has had a beat to read.
watch([incoming, reduceMotion], (_value, _old, onCleanup) => {
  const entry = incoming.value
  if (!entry) {
    return
  }
  const id = setTimeout(
    () => {
      const copy = [...rows.value]
      const at = copy.findIndex(r => r.id === entry.after)
      copy.splice(at < 0 ? copy.length : at + 1, 0, entry.row)
      rows.value = copy
      incoming.value = null
    },
    reduceMotion.value ? 0 : 320,
  )
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

const hasReplaced = computed(() => rows.value.some(r => r.state === 'replaced'))
const hasNew = computed(() => rows.value.some(r => r.state === 'new'))

// Struck facts fold away once they have been read.
watch([hasReplaced, reduceMotion], (_value, _old, onCleanup) => {
  if (!hasReplaced.value) {
    return
  }
  const id = setTimeout(
    () => {
      rows.value = rows.value.filter(r => r.state !== 'replaced')
    },
    reduceMotion.value ? 0 : 1600,
  )
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

// New facts lose their tint.
watch(hasNew, (_value, _old, onCleanup) => {
  if (!hasNew.value) {
    return
  }
  const id = setTimeout(() => {
    rows.value = rows.value.map(r => (r.state === 'new' ? { ...r, state: 'live' as const } : r))
  }, 2400)
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

watch(flash, (_value, _old, onCleanup) => {
  if (!flash.value) {
    return
  }
  const id = setTimeout(() => {
    flash.value = null
  }, 1200)
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

watch(undo, (_value, _old, onCleanup) => {
  const entry = undo.value
  if (!entry) {
    return
  }
  const id = setTimeout(() => {
    emit('forget', toItem(entry.row))
    undo.value = null
  }, 5000)
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

const messageCount = computed(() => messages.value.length)
const lastSaved = computed(() => last.value?.saved)
watch([messageCount, lastSaved], () => {
  const el = threadEl.value
  if ((messageCount.value > 1 || lastSaved.value) && el) {
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }
}, { flush: 'post' })

function reply(change: MemoryChange): void {
  messages.value = [
    ...messages.value,
    { id: uid('a'), role: 'assistant', text: change.reply },
  ]
  shown.value = 0
  pending.value = change
}

function send(raw: string): void {
  const text = raw.trim()
  if (!text || busy.value) {
    return
  }
  const change = enabled.value
    ? (props.remember ?? demoRemember)(text, rows.value.filter(r => r.state !== 'replaced').map(toItem))
    : { reply: 'Memory is off, so I won\'t save anything from this chat.' }
  used.value = [...used.value, text]
  draft.value = ''
  messages.value = [...messages.value, { id: uid('u'), role: 'user', text }]
  if (!('then' in change)) {
    reply(change)
    return
  }
  thinking.value = true
  change
    .then(reply, (e: unknown) => {
      messages.value = [
        ...messages.value,
        { id: uid('a'), role: 'assistant', text: reasonOf(e), error: true },
      ]
    })
    .finally(() => {
      thinking.value = false
    })
}

function forget(row: Row): void {
  if (hadFocus()) {
    focusNext = 'undo'
  }
  const index = rows.value.findIndex(r => r.id === row.id)
  rows.value = rows.value.filter(r => r.id !== row.id)
  // A second Forget closes the first one's Undo, so it's gone for good.
  if (undo.value) {
    emit('forget', toItem(undo.value.row))
  }
  undo.value = { row, index }
}

function restoreRow(): void {
  const entry = undo.value
  if (!entry) {
    return
  }
  if (hadFocus()) {
    focusNext = { row: entry.row.id }
  }
  const copy = [...rows.value]
  copy.splice(entry.index, 0, { ...entry.row, state: 'live' })
  rows.value = copy
  undo.value = null
}

function edit(row: Row, text: string): void {
  rows.value = rows.value.map(r =>
    r.id === row.id ? { ...r, text, saved: 'Today' } : r,
  )
  emit('edit', { ...toItem(row), text, saved: 'Today' })
}

const left = computed(() => props.suggestions.filter(s => !used.value.includes(s)))
const live = computed(() => rows.value.filter(r => r.state !== 'replaced'))
const groups = computed(() => [
  ...GROUPS.filter(g => rows.value.some(r => r.group === g)),
  ...new Set(rows.value.map(r => r.group).filter(g => !GROUPS.includes(g))),
])
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        '@container w-full max-w-3xl overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
        props.class,
      )"
      :data-state="busy ? 'busy' : 'idle'"
    >
      <div class="grid @xl:grid-cols-[minmax(0,1fr)_17.5rem]">
        <section
          aria-label="Chat"
          class="flex min-w-0 flex-col border-black/[0.06] @xl:border-r border-b @xl:border-b-0 dark:border-white/[0.08]"
        >
          <header class="flex h-11 items-center border-black/[0.06] border-b px-4 dark:border-white/[0.08]">
            <h2 class="font-medium text-[13px] text-zinc-900 dark:text-zinc-100">
              {{ title }}
            </h2>
          </header>
          <div
            ref="thread"
            class="h-80 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:thin]"
          >
            <template v-for="message in messages" :key="message.id">
              <motion.div
                v-if="message.role === 'user'"
                :animate="{ opacity: 1, y: 0 }"
                class="flex justify-end"
                :initial="{ opacity: 0, y: 8 }"
                :transition="{ duration: 0.25, ease: EASE_OUT }"
              >
                <p class="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[13px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100">
                  {{ message.text }}
                </p>
              </motion.div>
              <div v-else class="space-y-2">
                <p
                  :class="cn(
                    'text-[13px] leading-relaxed',
                    message.error
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-zinc-800 dark:text-zinc-200',
                  )"
                  :role="message.error ? 'alert' : undefined"
                >
                  {{ message === last ? words.slice(0, shown).join('') : message.text }}
                </p>
                <AnimatePresence>
                  <motion.button
                    v-if="message.saved"
                    :animate="{ opacity: 1, y: 0 }"
                    class="flex max-w-full items-center gap-1.5 rounded-md py-0.5 pr-1.5 text-left text-[12px] text-zinc-500 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 transition-colors duration-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                    :initial="{ opacity: 0, y: 4 }"
                    :transition="{ duration: 0.25, ease: EASE_OUT }"
                    type="button"
                    @click="flash = message.saved ?? null"
                  >
                    <Bookmark
                      aria-hidden="true"
                      class="size-3 shrink-0 fill-current"
                    />
                    <span class="truncate">{{ message.replaced ? 'Memory updated' : 'Saved to memory' }}<span class="text-zinc-500 dark:text-zinc-400">{{ ` · ${message.savedText}` }}</span></span>
                  </motion.button>
                </AnimatePresence>
              </div>
            </template>
            <Thinking v-if="thinking" />
          </div>
          <div class="space-y-2 p-2 pt-0">
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.div
                v-if="left.length > 0"
                key="chips"
                :class="cn(
                  'flex flex-wrap gap-1.5 px-1 transition-opacity duration-150',
                  busy && 'opacity-40',
                )"
                :exit="{ opacity: 0 }"
              >
                <AnimatePresence :initial="false" mode="popLayout">
                  <motion.button
                    v-for="s in left.slice(0, 3)"
                    :key="s"
                    :animate="{ opacity: 1 }"
                    class="h-7 max-w-full truncate rounded-full px-3 text-[12px] text-zinc-600 ring-1 ring-black/[0.08] outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 transition-colors duration-100 hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200/80 dark:text-zinc-300 dark:ring-white/10 dark:active:bg-white/[0.12] dark:hover:bg-white/[0.07] dark:hover:text-white"
                    :disabled="busy"
                    :exit="{ opacity: 0, transition: { duration: 0.12 } }"
                    :initial="{ opacity: 0 }"
                    layout
                    :transition="{ duration: 0.2, ease: EASE_OUT }"
                    type="button"
                    @click="send(s)"
                  >
                    {{ s }}
                  </motion.button>
                </AnimatePresence>
              </motion.div>
            </AnimatePresence>
            <form
              class="flex items-center gap-2 rounded-full bg-zinc-50 py-1.5 pr-1.5 pl-4 ring-1 ring-black/[0.07] dark:bg-zinc-800/60 dark:ring-white/[0.08]"
              @submit.prevent="send(draft)"
            >
              <input
                v-model="draft"
                aria-label="Message"
                class="h-8 min-w-0 flex-1 bg-transparent text-[13px] text-zinc-900 caret-emerald-500 outline-hidden placeholder:text-zinc-500 dark:text-zinc-100 dark:caret-emerald-400 dark:placeholder:text-zinc-400 [@media(pointer:coarse)]:text-base"
                placeholder="Tell it something about you…"
              >
              <button
                aria-label="Send"
                class="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 transition-[background-color,opacity] duration-150 hover:bg-zinc-800 active:bg-zinc-700 disabled:opacity-30 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
                :disabled="!draft.trim() || busy"
                type="submit"
              >
                <ArrowUp class="size-3.5" />
              </button>
            </form>
          </div>
        </section>

        <section
          ref="memory"
          aria-label="Memory"
          class="flex min-w-0 flex-col bg-zinc-50/60 dark:bg-zinc-950/30"
        >
          <header class="flex h-11 items-center gap-2 border-black/[0.06] border-b px-4 dark:border-white/[0.08]">
            <h2 class="font-medium text-[13px] text-zinc-900 dark:text-zinc-100">
              Memory
            </h2>
            <span class="text-[12px] text-zinc-500 tabular-nums dark:text-zinc-400">{{ live.length }}</span>
            <MemorySwitch :on="enabled" @toggle="enabled = !enabled" />
          </header>
          <div
            :class="cn(
              'flex-1 space-y-4 px-2 py-3 transition-opacity duration-200',
              !enabled && 'opacity-50',
            )"
          >
            <div v-for="group in groups" :key="group">
              <p class="px-2 pb-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {{ group }}
              </p>
              <ul>
                <AnimatePresence :initial="false">
                  <MemoryRow
                    v-for="row in rows.filter(r => r.group === group)"
                    :key="row.id"
                    :flash="flash === row.id"
                    :row="row"
                    @edit="(text: string) => edit(row, text)"
                    @forget="forget(row)"
                  />
                </AnimatePresence>
              </ul>
            </div>
          </div>
          <div ref="undo-bar" aria-live="polite" class="h-10 px-2 pb-2">
            <AnimatePresence>
              <motion.div
                v-if="undo"
                :animate="{ opacity: 1, y: 0 }"
                class="flex h-8 items-center gap-2 rounded-full bg-zinc-900 pr-1 pl-3.5 text-[12px] text-white dark:bg-zinc-100 dark:text-zinc-900"
                :exit="{ opacity: 0, y: 4, transition: { duration: 0.15 } }"
                :initial="{ opacity: 0, y: 4 }"
                :transition="{ duration: 0.2, ease: EASE_OUT }"
              >
                <span class="min-w-0 flex-1 truncate">{{ `Forgot “${undo.row.text}”` }}</span>
                <button
                  class="h-6 shrink-0 rounded-full px-2.5 font-medium outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-300 dark:focus-visible:ring-zinc-600 transition-colors duration-100 hover:bg-white/15 active:bg-white/25 dark:active:bg-black/15 dark:hover:bg-black/10"
                  type="button"
                  @click="restoreRow"
                >
                  Undo
                </button>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  </MotionConfig>
</template>
