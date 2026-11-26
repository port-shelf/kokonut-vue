<!--
  AI Redact: masks names, emails, card numbers and keys as placeholders before a prompt is sent, then fills the real values back into the reply.
  Ported from Kokonut UI's ai-redact (https://kokonutui.com/docs/ai/ai-redact, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { RedactMessage, Reply } from '.'
import { ArrowUp, ShieldCheck } from '@lucide/vue'
import { AnimatePresence, MotionConfig, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_NAMES, DEMO_TEXT, demoRespond } from './defaults'
import { Highlights } from './Highlights'
import Segments from './Segments.vue'
import TokenChip from './TokenChip.vue'
import { detect, flatten, keepKey, pieces, readReply, reasonOf, restore, toSegments, uid } from './utils'
import ViewSwitch from './ViewSwitch.vue'

export interface AiRedactProps {
  title?: string
  /** Text already in the composer when it mounts. */
  defaultValue?: string
  /** Names to mask, e.g. contacts from your CRM. Regexes cover the rest. */
  names?: string[]
  /**
   * Answers the masked prompt. It only ever sees placeholders like
   * `EMAIL_1`; any it writes back are filled in on this side. Return the
   * reply, a Promise of it, or a stream of text deltas (like the AI SDK's
   * `textStream`). Throw and the reply shows the error's message.
   */
  respond?: (masked: string, signal: AbortSignal) => Reply
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiRedactProps>(), {
  title: 'Support assistant',
  defaultValue: DEMO_TEXT,
  names: () => DEMO_NAMES,
  respond: undefined,
})

const reduceMotion = useReducedMotion()
const text = ref(props.defaultValue)
const kept = shallowRef<Set<string>>(new Set())
const messages = shallowRef<RedactMessage[]>([])
const shown = ref(0)
const restored = ref(true)
const modelView = ref(false)
const pointed = ref<string | null>(null)
// A streamed reply is still arriving; its placeholders stay until it ends.
const receiving = ref(false)
let abort: AbortController | undefined
const textareaEl = useTemplateRef<HTMLTextAreaElement>('textarea')
const highlightEl = useTemplateRef<HTMLDivElement>('highlight')
const threadEl = useTemplateRef<HTMLDivElement>('thread')

const matches = computed(() => detect(text.value, props.names))
const tokens = computed(() => [...new Map(matches.value.map(m => [m.token, m])).values()])
const masking = computed(() => tokens.value.filter(t => !kept.value.has(keepKey(t))))

const reply = computed(() => messages.value.at(-1))
const replyPieces = computed(() => reply.value?.role === 'assistant' ? pieces(reply.value.segments) : [])
const streaming = computed(
  () => reply.value?.role === 'assistant' && (receiving.value || shown.value < replyPieces.value.length),
)

// Grow the composer with its text, so the highlight layer lines up.
function grow(): void {
  const el = textareaEl.value
  if (!el) {
    return
  }
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}
onMounted(grow)
watch(text, grow, { flush: 'post' })

// Stream the reply with placeholders, then fill the real values back in.
watch([reply, replyPieces, shown, reduceMotion, receiving], (_value, _old, onCleanup) => {
  if (reply.value?.role !== 'assistant') {
    return
  }
  if (reduceMotion.value) {
    shown.value = replyPieces.value.length
    restored.value = true
    return
  }
  if (shown.value < replyPieces.value.length) {
    const id = setTimeout(() => {
      shown.value += 1
    }, 38)
    onCleanup(() => clearTimeout(id))
    return
  }
  if (receiving.value) {
    return
  }
  const id = setTimeout(() => {
    restored.value = true
  }, 420)
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

onBeforeUnmount(() => abort?.abort())

watch([() => messages.value.length, shown], () => {
  const el = threadEl.value
  if (messages.value.length > 0 && el) {
    el.scrollTo({ top: el.scrollHeight + shown.value, behavior: 'smooth' })
  }
}, { flush: 'post' })

function send(): void {
  if (!text.value.trim() || streaming.value) {
    return
  }
  const found = matches.value
  const segments = toSegments(text.value, found, kept.value)
  const controller = new AbortController()
  abort = controller
  const result = (props.respond ?? demoRespond)(flatten(segments), controller.signal)
  const id = uid()
  const write = (next: Partial<RedactMessage>): void => {
    messages.value = messages.value.map(m => (m.id === id ? { ...m, ...next } : m))
  }
  messages.value = [
    ...messages.value,
    { id: uid(), role: 'user', segments },
    {
      id,
      role: 'assistant',
      segments: typeof result === 'string' ? restore(result, found) : [],
    },
  ]
  shown.value = 0
  restored.value = false
  text.value = ''
  kept.value = new Set()
  if (typeof result === 'string') {
    return
  }
  receiving.value = true
  readReply(result, next => write({ segments: restore(next, found) }))
    .catch((e: unknown) => {
      if (!controller.signal.aborted) {
        write({ segments: [reasonOf(e)], error: true })
      }
    })
    .finally(() => {
      receiving.value = false
    })
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    send()
  }
}

function onScroll(event: Event): void {
  // Past max height the textarea scrolls; the highlights follow.
  const layer = highlightEl.value
  if (layer) {
    layer.style.transform = `translateY(${-(event.currentTarget as HTMLTextAreaElement).scrollTop}px)`
  }
}

function toggle(key: string): void {
  const next = new Set(kept.value)
  if (next.has(key)) {
    next.delete(key)
  }
  else {
    next.add(key)
  }
  kept.value = next
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        'flex w-full max-w-lg flex-col rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
        props.class,
      )"
      :data-state="streaming ? 'streaming' : 'idle'"
    >
      <header class="flex items-center gap-2 border-black/[0.06] border-b py-2.5 pr-2.5 pl-4 dark:border-white/[0.08]">
        <ShieldCheck
          aria-hidden="true"
          class="size-3.5 text-zinc-400 dark:text-zinc-500"
        />
        <h2 class="min-w-0 flex-1 truncate font-medium text-[13px] text-zinc-900 dark:text-zinc-100">
          {{ title }}
        </h2>
        <ViewSwitch :model="modelView" @change="(value: boolean) => (modelView = value)" />
      </header>

      <div
        ref="thread"
        class="h-64 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:thin]"
      >
        <p
          v-if="messages.length === 0"
          class="mx-auto max-w-72 pt-16 text-center text-[12px] text-zinc-500 leading-relaxed dark:text-zinc-400"
        >
          Names, emails, numbers and keys are swapped for placeholders
          before anything leaves the browser. Replies are filled back in
          here.
        </p>
        <template v-for="message in messages" :key="message.id">
          <div v-if="message.role === 'user'" class="flex justify-end">
            <p class="max-w-[88%] rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[13px] text-zinc-800 leading-6 dark:bg-zinc-800 dark:text-zinc-100">
              <Segments :masked="modelView" :segments="message.segments" />
            </p>
          </div>
          <p
            v-else
            :class="cn(
              'text-[13px] leading-6',
              message.error
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-zinc-800 dark:text-zinc-200',
            )"
            :role="message.error ? 'alert' : undefined"
          >
            <Segments
              hide-secrets
              :masked="modelView || (message === reply && !restored)"
              :segments="message === reply ? replyPieces.slice(0, shown) : message.segments"
            />
          </p>
        </template>
      </div>

      <div class="p-2 pt-0">
        <div class="rounded-2xl bg-zinc-50 ring-1 ring-black/[0.07] dark:bg-zinc-800/60 dark:ring-white/[0.08]">
          <div class="relative px-3 pt-2.5">
            <!-- Highlights sit under the transparent textarea, letter for letter. -->
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-x-3 top-2.5 bottom-0 overflow-hidden [scrollbar-gutter:stable]"
            >
              <div
                ref="highlight"
                class="whitespace-pre-wrap break-words text-[13px] text-transparent leading-6 [@media(pointer:coarse)]:text-base"
              >
                <Highlights :kept="kept" :matches="matches" :pointed="pointed" :text="text" />
              </div>
            </div>
            <textarea
              ref="textarea"
              v-model="text"
              aria-label="Message"
              class="relative block max-h-40 min-h-12 w-full resize-none overflow-y-auto bg-transparent text-[13px] text-zinc-900 leading-6 caret-orange-500 outline-hidden [scrollbar-gutter:stable] placeholder:text-zinc-500 dark:text-zinc-100 dark:caret-orange-400 dark:placeholder:text-zinc-400 [@media(pointer:coarse)]:text-base"
              placeholder="Paste a customer message…"
              rows="2"
              @keydown="onKeyDown"
              @scroll="onScroll"
            />
          </div>
          <div class="flex items-end gap-2 p-2">
            <div class="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-1">
              <span
                v-if="tokens.length === 0"
                class="px-1 text-[11px] text-zinc-500 dark:text-zinc-400"
              >
                Nothing to mask
              </span>
              <AnimatePresence :initial="false" mode="popLayout">
                <TokenChip
                  v-for="t in tokens"
                  :key="t.token"
                  :kept="kept.has(keepKey(t))"
                  :match="t"
                  @point="(on: boolean) => (pointed = on ? t.token : null)"
                  @toggle="toggle(keepKey(t))"
                />
              </AnimatePresence>
            </div>
            <button
              aria-label="Send"
              class="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden transition-[background-color,opacity] duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-50 active:bg-zinc-700 disabled:opacity-30 dark:bg-white dark:text-zinc-900 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
              :disabled="!text.trim() || streaming"
              type="button"
              @click="send"
            >
              <ArrowUp class="size-3.5" />
            </button>
          </div>
        </div>
        <p
          aria-live="polite"
          class="flex h-7 items-center px-2 text-[11px] text-zinc-500 dark:text-zinc-400"
        >
          {{
            masking.length > 0
              ? `${masking.length} ${masking.length === 1 ? 'item' : 'items'} will be masked. Click one to send it as is.`
              : 'Sent exactly as written'
          }}
        </p>
      </div>
    </div>
  </MotionConfig>
</template>
