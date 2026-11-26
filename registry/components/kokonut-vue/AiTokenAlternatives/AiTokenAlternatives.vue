<!--
  AI Token Alternatives: an answer where every unsure word shows what else the model weighed. Pick another word and the reply writes itself again from there.
  Ported from Kokonut UI's ai-token-alternatives (https://kokonutui.com/docs/ai/ai-token-alternatives, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AnswerPiece, ComposedAnswer, OpenAlternatives, Token, TokenSlot } from '.'
import { AnimatePresence, MotionConfig, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Alternatives from './Alternatives.vue'
import { DEMO_PROMPT, DEMO_SLOTS, demoCompose } from './defaults'
import EditChips from './EditChips.vue'
import HeatSwitch from './HeatSwitch.vue'
import TokenView from './TokenView.vue'
import { defaults, MENU_WIDTH, normalize, reasonOf, tokenize } from './utils'

export interface AiTokenAlternativesProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** The words with alternatives. `compose` can return new ones instead. */
  slots?: TokenSlot[]
  /**
   * Builds the answer from the word picked in each slot. Return it or a
   * Promise of it: after a pick, the words up to that one stay and the rest
   * is written again once it arrives. `signal` aborts when another pick
   * replaces this one. Throw and the answer shows the error's message.
   */
  compose?: (
    choice: Record<string, string>,
    signal: AbortSignal,
  ) => ComposedAnswer | Promise<ComposedAnswer>
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiTokenAlternativesProps>(), {
  prompt: undefined,
  slots: undefined,
  compose: undefined,
})

const isDemo = computed(() => props.compose === undefined)
const compose = computed(() => props.compose ?? demoCompose)
const shownPrompt = computed(() => isDemo.value ? (props.prompt ?? DEMO_PROMPT) : props.prompt)
const reduceMotion = useReducedMotion()
const startSlots: TokenSlot[] = props.slots ?? (isDemo.value ? DEMO_SLOTS : [])
const choice = shallowRef<Record<string, string>>(defaults(startSlots))

// The answer for the current choice. A Promise holds the old answer (cut at
// `keep` words) until the new one lands.
const answer = shallowRef<{ pieces: AnswerPiece[], slots: TokenSlot[] }>({ pieces: [], slots: startSlots })
const loading = ref(false)
const error = ref<string>()
let controller: AbortController | undefined
function compute(): void {
  controller?.abort()
  const current = new AbortController()
  controller = current
  const result = compose.value(choice.value, current.signal)
  error.value = undefined
  if (!(result instanceof Promise)) {
    answer.value = normalize(result, startSlots)
    loading.value = false
    return
  }
  loading.value = true
  result.then(
    (next) => {
      if (!current.signal.aborted) {
        answer.value = normalize(next, startSlots)
        loading.value = false
      }
    },
    (e: unknown) => {
      if (!current.signal.aborted) {
        error.value = reasonOf(e)
        loading.value = false
      }
    },
  )
}
onMounted(compute)
watch(choice, compute, { flush: 'post' })
onBeforeUnmount(() => controller?.abort())

const slots = computed(() => answer.value.slots)
// Words up to the last pick stay while the rest is being written again.
const keep = ref(0)
const shown = ref(0)
const open = ref<OpenAlternatives | null>(null)
const heat = ref(false)
// Only a rewrite the user asked for is announced, not the first answer.
const edited = ref(false)
const answerEl = useTemplateRef<HTMLDivElement>('answerBox')
const textEl = useTemplateRef<HTMLParagraphElement>('text')
/** Holds the height while a rewrite streams, so the card does not jump. */
const minHeight = ref<number>()
const tokenEls = new Map<string, HTMLButtonElement>()

function tokenRef(token: Token): (node: unknown) => void {
  return (node) => {
    const el = node instanceof HTMLElement ? node : ((node as { $el?: HTMLElement } | null)?.$el ?? null)
    if (token.slot && el) {
      tokenEls.set(token.slot, el as HTMLButtonElement)
    }
  }
}

const tokens = computed(() => tokenize(answer.value.pieces, choice.value, slots.value))
const waiting = computed(() => loading.value)
// While the rest is on its way, or failed to come, only the kept words show.
const cut = computed(() => waiting.value || Boolean(error.value))
const visible = computed(() => cut.value ? Math.min(shown.value, keep.value) : shown.value)
const streaming = computed(() => waiting.value || (!cut.value && shown.value < tokens.value.length))

// Stream the answer in a word at a time.
watch([shown, streaming, waiting, tokens, reduceMotion], (_value, _old, onCleanup) => {
  if (!streaming.value || waiting.value) {
    return
  }
  if (reduceMotion.value) {
    shown.value = tokens.value.length
    return
  }
  const word = tokens.value[shown.value]?.word ?? ''
  const id = setTimeout(
    () => {
      shown.value += 1
    },
    26 + Math.min(40, word.length * 6),
  )
  onCleanup(() => clearTimeout(id))
}, { flush: 'post' })

function pick(slotId: string, text: string): void {
  const index = tokens.value.findIndex(t => t.slot === slotId)
  open.value = null
  // The list unmounts, so focus goes back to the word either way.
  requestAnimationFrame(() => tokenEls.get(slotId)?.focus({ preventScroll: true }))
  if (choice.value[slotId] === text) {
    return
  }
  minHeight.value = textEl.value?.offsetHeight
  edited.value = true
  choice.value = { ...choice.value, [slotId]: text }
  // Keep everything up to the new word, then write the rest again.
  shown.value = index + 1
  keep.value = index + 1
}

function toggle(token: Token): void {
  const slotId = token.slot
  const button = slotId ? tokenEls.get(slotId) : undefined
  const box = answerEl.value
  if (!(slotId && button && box)) {
    return
  }
  if (open.value?.slot === slotId) {
    open.value = null
    return
  }
  const b = button.getBoundingClientRect()
  const r = box.getBoundingClientRect()
  open.value = {
    slot: slotId,
    x: Math.max(0, Math.min(b.left - r.left - 10, r.width - MENU_WIDTH)),
    y: b.bottom - r.top + 6,
  }
}

function close(): void {
  const slotId = open.value?.slot
  open.value = null
  if (slotId) {
    tokenEls.get(slotId)?.focus({ preventScroll: true })
  }
}

// Click outside closes the list.
watch(open, (value, _old, onCleanup) => {
  if (!value) {
    return
  }
  const onDown = (event: PointerEvent): void => {
    const target = event.target as Node
    if (!answerEl.value?.contains(target)) {
      open.value = null
    }
  }
  document.addEventListener('pointerdown', onDown)
  onCleanup(() => document.removeEventListener('pointerdown', onDown))
}, { flush: 'post' })

const edits = computed(() => slots.value.filter(
  s => s.id in choice.value && choice.value[s.id] !== s.options[0]?.text,
))
const openSlot = computed(() => slots.value.find(s => s.id === open.value?.slot))

function reset(): void {
  const first = tokens.value.findIndex(
    t => t.slot && edits.value.some(s => s.id === t.slot),
  )
  minHeight.value = textEl.value?.offsetHeight
  edited.value = true
  choice.value = defaults(slots.value)
  // Like a pick: the word itself lands at once, the rest is written again.
  shown.value = first + 1
  keep.value = first + 1
  // Reset leaves with the chips; focus goes to the first word that changed back.
  const slot = tokens.value[first]?.slot
  requestAnimationFrame(() => {
    if (slot) {
      tokenEls.get(slot)?.focus({ preventScroll: true })
    }
  })
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        'w-full max-w-md rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
        props.class,
      )"
      :data-state="streaming ? 'streaming' : 'idle'"
    >
      <div v-if="shownPrompt" class="flex justify-end px-4 pt-4">
        <p class="max-w-[85%] rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[13px] text-zinc-700 leading-snug dark:bg-zinc-800 dark:text-zinc-200">
          {{ shownPrompt }}
        </p>
      </div>

      <div ref="answerBox" class="relative px-4 pt-4 pb-5">
        <p
          ref="text"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :style="{ minHeight: streaming && minHeight !== undefined ? `${minHeight}px` : undefined }"
        >
          <TokenView
            v-for="token in tokens.slice(0, visible)"
            :key="token.key"
            :active="open?.slot === token.slot && Boolean(token.slot)"
            :edited="Boolean(token.slot) && edits.some(s => s.id === token.slot)"
            :heat="heat"
            :set-ref="tokenRef(token)"
            :token="token"
            @toggle="toggle(token)"
          />
          <span
            v-if="streaming"
            aria-hidden="true"
            class="ml-0.5 inline-block h-4 w-[7px] translate-y-[3px] animate-pulse rounded-[2px] bg-zinc-800 motion-reduce:animate-none dark:bg-zinc-200"
          />
        </p>
        <p
          v-if="error"
          class="mt-2 text-[12.5px] text-rose-600 dark:text-rose-400"
          role="alert"
        >
          {{ error }}
        </p>

        <AnimatePresence>
          <Alternatives
            v-if="open && openSlot"
            :key="openSlot.id"
            :current="choice[openSlot.id]"
            :entry="openSlot"
            :x="open.x"
            :y="open.y"
            @close="close"
            @pick="(text: string) => pick(openSlot!.id, text)"
          />
        </AnimatePresence>
      </div>

      <footer class="flex min-h-12 flex-wrap items-center gap-2 border-black/[0.06] border-t px-4 py-2.5 dark:border-white/[0.08]">
        <HeatSwitch :on="heat" @toggle="heat = !heat" />
        <div class="ml-auto flex flex-wrap items-center justify-end gap-1.5">
          <p v-if="edits.length === 0" class="text-[12px] text-zinc-500 dark:text-zinc-400">
            Click a dotted word to swap it
          </p>
          <EditChips
            v-else
            :choice="choice"
            :edits="edits"
            @reset="reset"
            @revert="(slot: TokenSlot) => pick(slot.id, slot.options[0].text)"
          />
        </div>
      </footer>
      <p aria-live="polite" class="sr-only">
        {{ edited && !streaming ? 'Answer updated' : '' }}
      </p>
    </div>
  </MotionConfig>
</template>
