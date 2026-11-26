<!--
  AI Message Queue: keep typing while the agent works. Follow-ups stack above the composer, where you can reorder, edit or send one now, and go in one by one when the run ends.
  Ported from Kokonut UI's ai-message-queue (https://kokonutui.com/docs/ai/ai-message-queue, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AgentEntry, AgentResponse, AgentUpdate, Entry, QueuedMessage, UserEntry } from '.'
import { CornerDownLeft } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AgentBlock from './AgentBlock.vue'
import ComposerAction from './ComposerAction.vue'
import { DEMO_PROMPT, DEMO_QUEUE } from './defaults'
import QueueList from './QueueList.vue'
import { APPLE, demoRespond, EASE_OUT, isStream, reasonOf, uid } from './utils'

export interface AiMessageQueueProps {
  title?: string
  /**
   * The message the agent is working on when the component mounts. The
   * demo's when `respond` is left out.
   */
  initialPrompt?: string
  /** Follow-ups already waiting in the queue. */
  initialQueue?: string[]
  /**
   * Runs the agent on a message. Return a stream of updates (steps as they
   * start, reply text as it comes) and the run follows it, ending when the
   * stream does. Stop and Send now abort `signal`; a throw ends the run with
   * the error's message. Or return fixed steps and a reply, played on
   * `stepMs`. Demo when omitted.
   */
  respond?: (
    text: string,
    signal: AbortSignal,
  ) => AgentResponse | AsyncIterable<AgentUpdate>
  /** Milliseconds per step of a run with fixed steps. */
  stepMs?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiMessageQueueProps>(), {
  title: 'Auth refactor',
  initialPrompt: undefined,
  initialQueue: undefined,
  respond: undefined,
  stepMs: 1700,
})

const emit = defineEmits<{
  /** Called with the queue whenever it changes, to keep it across reloads. */
  queueChange: [queue: QueuedMessage[]]
}>()

const isDemo = computed(() => props.respond === undefined)
function respond(text: string, signal: AbortSignal): AgentResponse | AsyncIterable<AgentUpdate> {
  return (props.respond ?? demoRespond)(text, signal)
}
const firstPrompt = computed(() =>
  isDemo.value ? (props.initialPrompt ?? DEMO_PROMPT) : props.initialPrompt,
)

const entries = shallowRef<Entry[]>(
  isDemo.value && firstPrompt.value
    ? [
        { id: 'u-0', role: 'user', text: firstPrompt.value },
        {
          id: 'a-0',
          role: 'agent',
          ...demoRespond(firstPrompt.value),
          step: 0,
          status: 'running',
          seconds: 0,
        },
      ]
    : [],
)
const queue = shallowRef<QueuedMessage[]>(
  (props.initialQueue ?? (isDemo.value ? DEMO_QUEUE : [])).map((text, i) => ({
    id: `q-${i}`,
    text,
  })),
)
const controllers = new Map<string, AbortController>()
const paused = ref(false)
const draft = ref('')
const announcement = ref('')
const scrollEl = useTemplateRef<HTMLDivElement>('scroll')
const inputEl = useTemplateRef<HTMLTextAreaElement>('input')

/** ⌘ on Apple devices, Ctrl elsewhere. Starts as ⌘ so the server render matches. */
const mod = ref('⌘')
/** The effects below start once the component is mounted. */
const mounted = ref(false)
onMounted(() => {
  if (!APPLE.test(navigator.userAgent)) {
    mod.value = 'Ctrl'
  }
  mounted.value = true
})

const last = computed(() => entries.value.at(-1))
const runningEntry = computed<AgentEntry | undefined>(() => {
  const entry = last.value
  return entry?.role === 'agent' && entry.status === 'running' ? entry : undefined
})
const running = computed(() => runningEntry.value !== undefined)
const runId = computed(() => (runningEntry.value && !runningEntry.value.live ? runningEntry.value.id : null))
const runStep = computed(() => (runningEntry.value ? runningEntry.value.step : -1))

// Tells the app about every change after the first render.
watch(queue, value => emit('queueChange', value))

// Step a run with fixed steps along; a live one follows its stream.
watch([mounted, runId, runStep, () => props.stepMs], (_value, _old, onCleanup) => {
  const id = runId.value
  if (!mounted.value || !id || runStep.value < 0) {
    return
  }
  const timer = setTimeout(() => {
    entries.value = entries.value.map((e) => {
      if (e.id !== id || e.role !== 'agent') {
        return e
      }
      const step = e.step + 1
      return step >= e.steps.length
        ? { ...e, step, status: 'done' as const }
        : { ...e, step }
    })
  }, props.stepMs)
  onCleanup(() => clearTimeout(timer))
}, { flush: 'post' })

// A clock for the run, so "Working · 4s" keeps moving.
watch([mounted, running], (_value, _old, onCleanup) => {
  if (!mounted.value || !running.value) {
    return
  }
  const timer = setInterval(() => {
    entries.value = entries.value.map(e =>
      e.role === 'agent' && e.status === 'running'
        ? { ...e, seconds: e.seconds + 1 }
        : e,
    )
  }, 1000)
  onCleanup(() => clearInterval(timer))
}, { flush: 'post' })

function patch(id: string, change: (e: AgentEntry) => AgentEntry): void {
  entries.value = entries.value.map(e => (e.id === id && e.role === 'agent' ? change(e) : e))
}

/** Follows a live run's updates into its entry. */
async function follow(id: string, updates: AsyncIterable<AgentUpdate>, signal: AbortSignal): Promise<void> {
  try {
    for await (const update of updates) {
      if (signal.aborted) {
        return
      }
      patch(id, e =>
        'step' in update
          ? { ...e, steps: [...e.steps, update.step], step: e.steps.length }
          : { ...e, reply: e.reply + update.text })
    }
    patch(id, e =>
      e.status === 'running'
        ? { ...e, step: e.steps.length, status: 'done' }
        : e)
  }
  catch (error) {
    if (!signal.aborted) {
      patch(id, e => ({
        ...e,
        status: 'stopped',
        error: reasonOf(error),
      }))
      // A failed run holds the queue, so nothing builds on it.
      paused.value = true
    }
  }
  finally {
    controllers.delete(id)
  }
}

/** A user message and the agent's run on it. */
function startRun(text: string): Entry[] {
  const id = uid('a')
  const controller = new AbortController()
  const result = respond(text, controller.signal)
  const user: UserEntry = { id: uid('u'), role: 'user', text }
  const base = { id, role: 'agent' as const, step: 0, seconds: 0 }
  if (!isStream(result)) {
    return [user, { ...base, ...result, status: 'running' }]
  }
  controllers.set(id, controller)
  void follow(id, result, controller.signal)
  return [
    user,
    { ...base, steps: [], reply: '', status: 'running', live: true },
  ]
}

// Live: the first message's run starts once mounted.
let started = false
watch([mounted, isDemo, firstPrompt], () => {
  if (!mounted.value || started || isDemo.value || !firstPrompt.value) {
    return
  }
  started = true
  entries.value = startRun(firstPrompt.value)
}, { flush: 'post' })

// When a run ends, the next queued message goes in.
watch([mounted, running, paused, queue], (_value, _old, onCleanup) => {
  if (!mounted.value || running.value || paused.value || queue.value.length === 0) {
    return
  }
  const timer = setTimeout(() => {
    const [next] = queue.value
    queue.value = queue.value.slice(1)
    entries.value = [...entries.value, ...startRun(next.text)]
  }, 450)
  onCleanup(() => clearTimeout(timer))
}, { flush: 'post' })

// Keep the newest activity in view.
const entryCount = computed(() => entries.value.length)
const lastStep = computed(() => (last.value?.role === 'agent' ? last.value.step : 0))
watch([mounted, entryCount, lastStep], () => {
  const el = scrollEl.value
  if (mounted.value && entryCount.value > 0 && el) {
    el.scrollTo({ top: el.scrollHeight + lastStep.value, behavior: 'smooth' })
  }
}, { flush: 'post' })

onBeforeUnmount(() => {
  for (const c of controllers.values()) {
    c.abort()
  }
})

function stopCurrent(): void {
  for (const c of controllers.values()) {
    c.abort()
  }
  entries.value = entries.value.map(e =>
    e.role === 'agent' && e.status === 'running'
      ? { ...e, status: 'stopped' as const }
      : e,
  )
}

/** Interrupts the run and sends this message straight away. */
function sendNow(text: string): void {
  paused.value = false
  for (const c of controllers.values()) {
    c.abort()
  }
  entries.value = [
    ...entries.value.map(e =>
      e.role === 'agent' && e.status === 'running'
        ? { ...e, status: 'stopped' as const }
        : e,
    ),
    ...startRun(text),
  ]
}

function submit(now: boolean): void {
  const text = draft.value.trim()
  if (!text) {
    return
  }
  draft.value = ''
  if (running.value && !now) {
    // Upstream's counter can hand out an id the starting queue already has (q-1). Vue needs unique keys, so skip those.
    let id = uid('q')
    while (queue.value.some(m => m.id === id)) {
      id = uid('q')
    }
    queue.value = [...queue.value, { id, text }]
    return
  }
  if (running.value) {
    sendNow(text)
    return
  }
  paused.value = false
  entries.value = [...entries.value, ...startRun(text)]
}

function onKeyDown(event: KeyboardEvent): void {
  // Enter that confirms an IME candidate must not send.
  if (event.isComposing) {
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    submit(event.metaKey || event.ctrlKey)
  }
}

// Remove, Clear and Send now take their row (or the whole list) away, so
// focus goes to the composer instead of dropping to the page.
// Only from the keyboard: a tap shouldn't pop the on-screen keyboard.
function toComposer(): void {
  if (document.activeElement?.matches(':focus-visible')) {
    inputEl.value?.focus({ preventScroll: true })
  }
}

function onClear(): void {
  queue.value = []
  toComposer()
}

function onEdit(id: string, text: string): void {
  queue.value = queue.value.map(m => (m.id === id ? { ...m, text } : m))
}

function onMoved(text: string, position: number): void {
  announcement.value = `Moved "${text}" to position ${position}`
}

function onRemove(id: string): void {
  queue.value = queue.value.filter(m => m.id !== id)
  toComposer()
}

function onSendNow(message: QueuedMessage): void {
  queue.value = queue.value.filter(x => x.id !== message.id)
  sendNow(message.text)
  toComposer()
}

function onStop(): void {
  stopCurrent()
  paused.value = queue.value.length > 0
}

const queueing = computed(() => running.value && draft.value.trim().length > 0)
const action = computed<'stop' | 'queue' | 'send'>(() => {
  if (queueing.value) {
    return 'queue'
  }
  return running.value ? 'stop' : 'send'
})
const progress = computed(() => {
  const entry = runningEntry.value
  return entry && !entry.live && entry.steps.length > 0
    ? (entry.step + 1) / entry.steps.length
    : 0
})
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        'flex w-full max-w-md flex-col rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
        props.class,
      )"
      :data-state="running ? 'running' : 'idle'"
    >
      <header class="flex items-center gap-2 border-black/[0.06] border-b px-4 py-3 dark:border-white/[0.08]">
        <h2 class="min-w-0 flex-1 truncate font-medium text-[13px] text-zinc-900 dark:text-zinc-100">
          {{ title }}
        </h2>
        <span
          :class="cn(
            'text-[12px] tabular-nums',
            'flex items-center gap-1.5',
            running
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-zinc-500 dark:text-zinc-400',
          )"
        >
          <span
            aria-hidden="true"
            :class="cn(
              'size-1.5 rounded-full transition-colors duration-300',
              running
                ? 'bg-blue-500 dark:bg-blue-400'
                : 'bg-zinc-300 dark:bg-zinc-600',
            )"
          />
          {{ running ? 'Working' : 'Idle' }}
        </span>
      </header>

      <div
        ref="scroll"
        class="h-72 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:thin]"
      >
        <div class="flex min-h-full flex-col justify-end gap-4">
          <AnimatePresence :initial="false">
            <motion.div
              v-for="entry in entries"
              :key="entry.id"
              :animate="{ opacity: 1, y: 0 }"
              :initial="{ opacity: 0, y: 10 }"
              :transition="{ duration: 0.3, ease: EASE_OUT }"
            >
              <div v-if="entry.role === 'user'" class="flex justify-end">
                <p class="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[13px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100">
                  {{ entry.text }}
                </p>
              </div>
              <AgentBlock v-else :entry="entry" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div class="p-2 pt-0">
        <div class="rounded-2xl bg-zinc-50 ring-1 ring-black/[0.07] dark:bg-zinc-800/60 dark:ring-white/[0.08]">
          <QueueList
            :paused="paused && !running"
            :progress="progress"
            :queue="queue"
            @clear="onClear"
            @edit="onEdit"
            @moved="onMoved"
            @remove="onRemove"
            @reorder="(next: QueuedMessage[]) => queue = next"
            @resume="paused = false"
            @send-now="onSendNow"
          />
          <span aria-live="polite" class="sr-only">
            {{ announcement }}
          </span>
          <div class="flex items-end gap-2 p-2">
            <textarea
              ref="input"
              v-model="draft"
              aria-label="Message the agent"
              class="max-h-28 min-h-8 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-[13px] text-zinc-900 leading-5 caret-blue-500 outline-hidden placeholder:text-zinc-500 dark:text-zinc-100 dark:caret-blue-400 dark:placeholder:text-zinc-400 [@media(pointer:coarse)]:text-base"
              :placeholder="running ? 'Queue a follow-up…' : 'Ask the agent to do something…'"
              rows="1"
              @keydown="onKeyDown"
            />
            <ComposerAction
              :draft="draft"
              :mode="action"
              @send="submit(false)"
              @stop="onStop"
            />
          </div>
        </div>
        <p class="flex h-7 items-center gap-1 px-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          <template v-if="running">
            <CornerDownLeft aria-hidden="true" class="size-3" />
            to queue
            <span class="mx-1">·</span>
            <kbd class="font-sans">{{ mod }}</kbd>
            <CornerDownLeft aria-hidden="true" class="size-3" />
            to send now
          </template>
          <template v-else>
            The agent picks up queued messages when it finishes
          </template>
        </p>
      </div>
    </div>
  </MotionConfig>
</template>
