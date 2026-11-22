<!--
  Save Status: an autosave indicator. It follows the text as you type, saves after a pause, settles into a quiet "saved ago" timestamp, and queues changes while you're offline.
  Ported from Kokonut UI's save-status (https://kokonutui.com/docs/feedback/save-status, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { SaveState } from './defaults'
import { CloudOff, FileText, Wifi, WifiOff } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_TEXT, EASE_OUT, FRESH_MS, WORD } from './defaults'
import Kbd from './Kbd.vue'
import Pill from './Pill.vue'
import Roll from './Roll.vue'

export interface SaveStatusProps {
  title?: string
  defaultText?: string
  /** Pause after typing before a save starts, in ms. */
  idleMs?: number
  /** Stand-in for your save call: resolve when the server has it. */
  onSave?: (text: string) => Promise<void>
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<SaveStatusProps>(), {
  title: 'Launch notes',
  defaultText: DEMO_TEXT,
  idleMs: 700,
  onSave: () => new Promise<void>(resolve => window.setTimeout(resolve, 650)),
})

const WORDS_TRANSITION = { duration: 0.2, ease: EASE_OUT }
const ICON_TRANSITION = { duration: 0.18, ease: EASE_OUT }

function wait(ms: number): Promise<void> {
  return new Promise<void>(resolve => window.setTimeout(resolve, ms))
}

const text = ref(props.defaultText)
const online = ref(true)
const state = ref<SaveState>({ kind: 'saved', at: 0, fresh: false })
const now = ref(0)
let idle: number | undefined
let settle: number | undefined
let interval: number | undefined

// Start the clock after mount, so the server and client agree.
onMounted(() => {
  const start = Date.now()
  now.value = start
  const s = state.value
  if (s.kind === 'saved' && s.at === 0)
    state.value = { ...s, at: start }
  interval = window.setInterval(() => {
    now.value = Date.now()
  }, 5000)
})

onBeforeUnmount(() => {
  window.clearInterval(interval)
  window.clearTimeout(idle)
  window.clearTimeout(settle)
})

async function save(): Promise<void> {
  window.clearTimeout(idle)
  state.value = { kind: 'saving' }
  await props.onSave(text.value)
  const at = Date.now()
  now.value = at
  // Saved shows in green for a moment, then settles into a quiet timestamp.
  state.value = { kind: 'saved', at, fresh: true }
  window.clearTimeout(settle)
  settle = window.setTimeout(() => {
    const s = state.value
    if (s.kind === 'saved')
      state.value = { ...s, fresh: false }
  }, FRESH_MS)
}

// Each pause in typing is one change waiting to go up.
function queue(): void {
  const s = state.value
  state.value = {
    kind: 'offline',
    queued: (s.kind === 'offline' ? s.queued : 0) + 1,
  }
}

function onType(value: string): void {
  text.value = value
  if (state.value.kind !== 'offline')
    state.value = { kind: 'editing' }
  window.clearTimeout(idle)
  idle = window.setTimeout(() => {
    if (online.value)
      save()
    else
      queue()
  }, props.idleMs)
}

// Cmd/Ctrl+S saves now instead of waiting for the pause.
function onKeyDown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    if (online.value && state.value.kind === 'editing')
      save()
  }
}

async function sync(count: number): Promise<void> {
  for (let left = count; left > 0; left--) {
    state.value = { kind: 'syncing', left }
    await wait(380)
  }
  await save()
}

function toggle(): void {
  const next = !online.value
  online.value = next
  window.clearTimeout(idle)
  if (next) {
    const s = state.value
    const queued = s.kind === 'offline' ? s.queued : 0
    if (queued > 0)
      sync(queued)
    else
      state.value = { kind: 'saved', at: Date.now(), fresh: false }
  }
  else {
    state.value = { kind: 'offline', queued: 0 }
  }
}

const words = computed(() => text.value.match(WORD)?.length ?? 0)
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        'w-full max-w-md overflow-hidden rounded-[24px] border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
        props.class,
      )"
    >
      <div class="flex h-14 items-center gap-2 border-zinc-200 border-b px-4 dark:border-zinc-800">
        <FileText
          aria-hidden="true"
          class="size-4 shrink-0 text-zinc-400 dark:text-zinc-500"
        />
        <span class="min-w-0 truncate font-medium text-[14px]">
          {{ title }}
        </span>
        <div class="ml-auto flex items-center gap-1.5">
          <Pill :now="now" :state="state" />
          <button
            :aria-label="online ? 'Go offline' : 'Go online'"
            :aria-pressed="!online"
            :class="cn(
              'flex size-8 items-center justify-center rounded-full outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
              online
                ? 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200 dark:text-zinc-400 dark:active:bg-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                : 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
            )"
            :title="online ? 'Go offline' : 'Go online'"
            type="button"
            @click="toggle"
          >
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.span
                :key="online ? 'on' : 'off'"
                :animate="{ opacity: 1, scale: 1, filter: 'blur(0px)' }"
                :exit="{ opacity: 0, scale: 0.8, filter: 'blur(2px)' }"
                :initial="{ opacity: 0, scale: 0.8, filter: 'blur(2px)' }"
                :transition="ICON_TRANSITION"
              >
                <Wifi v-if="online" aria-hidden="true" class="size-4" />
                <WifiOff v-else aria-hidden="true" class="size-4" />
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>

      <textarea
        :aria-label="title"
        class="block h-36 w-full resize-none bg-transparent px-4 py-3 text-[16px] leading-relaxed outline-hidden placeholder:text-zinc-500 sm:text-[15px] dark:placeholder:text-zinc-400"
        placeholder="Start typing…"
        :value="text"
        @input="onType(($event.target as HTMLTextAreaElement).value)"
        @keydown="onKeyDown"
      />

      <div class="relative h-10 overflow-hidden border-zinc-100 border-t text-[12px] dark:border-zinc-900">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.div
            v-if="online"
            key="words"
            :animate="{ opacity: 1, y: 0 }"
            class="flex h-10 items-center justify-between px-4 text-zinc-500 dark:text-zinc-400"
            :exit="{ opacity: 0, y: -8 }"
            :initial="{ opacity: 0, y: 8 }"
            :transition="WORDS_TRANSITION"
          >
            <span class="flex items-center gap-1 tabular-nums">
              <Roll :value="words" /> words
            </span>
            <span class="flex items-center gap-1.5">
              <Kbd>⌘</Kbd>
              <Kbd>S</Kbd>
              <span>save now</span>
            </span>
          </motion.div>
          <motion.div
            v-else
            key="offline"
            :animate="{ opacity: 1, y: 0 }"
            class="flex h-10 items-center gap-2 bg-orange-500/[0.07] px-4 text-orange-700 dark:text-orange-300"
            :exit="{ opacity: 0, y: -8 }"
            :initial="{ opacity: 0, y: 8 }"
            :transition="WORDS_TRANSITION"
          >
            <CloudOff aria-hidden="true" class="size-3.5 shrink-0" />
            Changes stay on this device until you're back online.
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  </MotionConfig>
</template>
