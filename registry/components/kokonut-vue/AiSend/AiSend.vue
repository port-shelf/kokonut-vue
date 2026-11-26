<!--
  AI Send: an email the assistant drafted, editable in place. Send starts a short countdown you can undo before anything goes out.
  Ported from Kokonut UI's ai-send (https://kokonutui.com/docs/ai/ai-send, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { DraftEmail } from '.'
import type { Status } from './utils'
import { Check, Mail } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AutoHeight from './AutoHeight.vue'
import { DEMO_DRAFT, DEMO_TEXT } from './defaults'
import Field from './Field.vue'
import SendButton from './SendButton.vue'
import { EASE_OUT, reasonOf } from './utils'

export interface AiSendProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** What the assistant says above the draft. */
  message?: string
  /**
   * The email, usually a tool's input. It can stream in: the body follows
   * it until the person edits it. Leave it out for the demo.
   */
  draft?: DraftEmail
  /** The model is still writing the draft, so Send waits. */
  writing?: boolean
  /** Seconds you have to undo before it really sends. */
  undoSeconds?: number
  /**
   * Called once the undo window has passed, with the final text. Return a
   * Promise to show it sending until it resolves; throw and the draft comes
   * back with the error's message.
   */
  onSend?: (draft: DraftEmail) => void | Promise<void>
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiSendProps>(), {
  prompt: undefined,
  message: undefined,
  draft: undefined,
  writing: false,
  undoSeconds: 5,
  onSend: undefined,
})

const isDemo = computed(() => props.draft === undefined)
const draft = computed(() => props.draft ?? DEMO_DRAFT)
const shownPrompt = computed(() => isDemo.value ? (props.prompt ?? DEMO_TEXT.prompt) : props.prompt)
const shownMessage = computed(() => isDemo.value ? (props.message ?? DEMO_TEXT.message) : props.message)
const id = useId()
const status = ref<Status>('draft')
// Follows the draft as it streams in, until the person edits it.
const edited = ref<string>()
const body = computed(() => edited.value ?? draft.value.body)
const left = ref(props.undoSeconds)
const error = ref<string>()
const sendButton = useTemplateRef<InstanceType<typeof SendButton>>('sendButton')

// Counts down the undo window, then sends for real.
watch([status, left], ([s, n], _old, onCleanup) => {
  if (s !== 'pending') {
    return
  }
  if (n > 0) {
    const t = setTimeout(() => {
      left.value -= 1
    }, 1000)
    onCleanup(() => clearTimeout(t))
    return
  }
  status.value = 'sending'
  Promise.resolve(props.onSend?.({ ...draft.value, body: body.value })).then(
    () => {
      status.value = 'sent'
    },
    (e: unknown) => {
      error.value = reasonOf(e)
      status.value = 'draft'
    },
  )
}, { flush: 'post' })

function send(): void {
  left.value = props.undoSeconds
  error.value = undefined
  status.value = 'pending'
}

function undo(): void {
  status.value = 'draft'
  requestAnimationFrame(() => sendButton.value?.focus())
}

function edit(e: Event): void {
  edited.value = (e.target as HTMLTextAreaElement).value
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="writing ? 'writing' : status"
    >
      <p
        v-if="shownPrompt"
        class="max-w-[85%] self-end text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100"
      >
        {{ shownPrompt }}
      </p>
      <p
        v-if="shownMessage"
        class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
      >
        {{ shownMessage }}
      </p>

      <AutoHeight class="rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.div
            v-if="status === 'sent'"
            key="sent"
            :animate="{ opacity: 1, filter: 'blur(0px)' }"
            class="flex items-center gap-3 px-4 py-3"
            :initial="{ opacity: 0, filter: 'blur(3px)' }"
            :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.08 }"
          >
            <motion.span
              :animate="{ scale: 1 }"
              class="flex size-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white dark:bg-blue-500"
              :initial="{ scale: 0.6 }"
              :transition="{
                type: 'spring',
                stiffness: 500,
                damping: 26,
                delay: 0.1,
              }"
            >
              <Check
                aria-hidden="true"
                class="size-3.5"
                :stroke-width="2.5"
              />
            </motion.span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] text-zinc-900 dark:text-zinc-100">
                <span class="font-medium">{{ `Sent to ${draft.toName}` }}</span>
                <span class="text-zinc-500 dark:text-zinc-400">{{ ' · just now' }}</span>
              </p>
              <p class="mt-0.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                {{ draft.subject }}
              </p>
            </div>
          </motion.div>
          <motion.div
            v-else
            key="draft"
            :exit="{ opacity: 0, filter: 'blur(3px)' }"
            :transition="{ duration: 0.2 }"
          >
            <dl class="divide-y divide-black/[0.06] px-4 text-[13px] dark:divide-white/[0.08]">
              <Field label="To">
                <span class="text-zinc-900 dark:text-zinc-100">{{ draft.toName }}</span>{{ ' ' }}<span class="text-zinc-500 dark:text-zinc-400">{{ draft.toEmail }}</span>
              </Field>
              <Field label="Subject">
                <span class="text-zinc-900 dark:text-zinc-100">{{ draft.subject }}</span>
              </Field>
            </dl>
            <!-- eslint-disable-next-line vue-a11y/label-has-for -->
            <label class="sr-only" :for="id">Message</label>
            <textarea
              :id="id"
              :class="cn(
                'field-sizing-content block w-full resize-none border-black/[0.06] border-t bg-transparent px-4 pt-3 pb-4 text-[14px] text-zinc-800 leading-6 caret-blue-500 outline-hidden transition-opacity duration-200 dark:border-white/[0.08] dark:text-zinc-200 dark:caret-blue-400',
                status !== 'draft' && 'opacity-70',
              )"
              :readonly="status !== 'draft' || writing"
              rows="6"
              :value="body"
              @input="edit"
            />
            <div class="flex items-center gap-2 border-black/[0.06] border-t px-3 py-2.5 dark:border-white/[0.08]">
              <span class="flex items-center gap-1.5 pl-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                <Mail aria-hidden="true" class="size-3.5" />
                {{ draft.from }}
              </span>
              <div class="ml-auto flex items-center gap-1.5">
                <AnimatePresence :initial="false">
                  <motion.button
                    v-if="status === 'pending'"
                    :animate="{ opacity: 1, x: 0 }"
                    class="h-8 rounded-full px-3 font-medium text-[13px] text-zinc-900 outline-hidden transition-colors duration-100 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-500 active:bg-zinc-200 dark:text-zinc-100 dark:active:bg-white/[0.11] dark:hover:bg-white/[0.07]"
                    :exit="{ opacity: 0, x: 6 }"
                    :initial="{ opacity: 0, x: 6 }"
                    :transition="{ duration: 0.18, ease: EASE_OUT }"
                    type="button"
                    @click="undo"
                  >
                    Undo
                  </motion.button>
                </AnimatePresence>
                <SendButton
                  ref="sendButton"
                  :disabled="writing"
                  :left="left"
                  :pending="status === 'pending' || status === 'sending'"
                  :total="undoSeconds"
                  @send="send"
                />
              </div>
            </div>
            <p
              v-if="error && status === 'draft'"
              class="px-4 pb-3 text-[12.5px] text-rose-600 dark:text-rose-400"
              role="alert"
            >
              {{ error }}
            </p>
          </motion.div>
        </AnimatePresence>
      </AutoHeight>
      <p aria-live="polite" class="sr-only">
        {{ status === 'pending' ? `Sending in ${left} seconds` : '' }}{{ status === 'sent' ? 'Sent' : '' }}
      </p>
    </div>
  </MotionConfig>
</template>
