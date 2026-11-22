<!--
  Morph Popover：按钮长成它打开的小表单，发送后缩成确认提示，标签随之滑上去变成标题。
  移植自 Kokonut UI 的 morph-popover（https://kokonutui.com/docs/buttons/morph-popover，MIT）。
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatePresence, LayoutGroup, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { pretendSend } from './defaults'

export interface MorphPopoverProps {
  /** The button's label, which slides up to become the panel's title. */
  label?: string
  /** Text shown in place of the default chat icon. Use the `icon` slot for anything richer. */
  icon?: string
  /** Placeholder of the message textarea. */
  placeholder?: string
  /** Shown in the small pill after sending. */
  sentLabel?: string
  /** Called with the text. A promise keeps the panel in its sending state. */
  onSubmit?: (value: string) => void | Promise<void>
  /** Which edge the panel grows from. */
  align?: 'start' | 'end'
  /** Panel width in px. */
  width?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

type Phase = 'idle' | 'open' | 'sending' | 'sent'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<MorphPopoverProps>(), {
  label: 'Feedback',
  placeholder: 'What would make this better?',
  sentLabel: 'Thanks!',
  onSubmit: pretendSend,
  align: 'start',
  width: 340,
})

defineSlots<{
  /** Icon before the label, on the button and in the open panel. Replaces the `icon` text and the default chat icon. */
  icon?: () => unknown
}>()

const MORPH = { type: 'spring', duration: 0.42, bounce: 0.14 } as const
const FADE = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const
const SENT_FOR = 1600
const BUTTON_HEIGHT = 36
const APPLE_PLATFORM = /Mac|iPhone|iPad/

const id = useId()
const phase = ref<Phase>('idle')
const value = ref('')
const shortcut = ref('Ctrl')
const size = ref<{ idle: number, sent: number } | null>(null)
const rootRef = useTemplateRef<HTMLDivElement>('root')
const textareaRef = useTemplateRef<HTMLTextAreaElement>('textarea')
const idleSizer = useTemplateRef<HTMLSpanElement>('idleSizer')
const sentSizer = useTemplateRef<HTMLSpanElement>('sentSizer')
let wasOpen = false
let stopObserving: (() => void) | undefined
onBeforeUnmount(() => stopObserving?.())

const expanded = computed(() => phase.value === 'open' || phase.value === 'sending')

const target = computed<{ width: number | string, height: number | string }>(() => {
  if (expanded.value)
    return { width: props.width, height: 'auto' }
  if (phase.value === 'sent')
    return { width: size.value?.sent ?? 'auto', height: BUTTON_HEIGHT }
  return { width: size.value?.idle ?? 'auto', height: BUTTON_HEIGHT }
})

const animateTo = computed(() => ({
  ...target.value,
  borderRadius: expanded.value ? 16 : BUTTON_HEIGHT / 2,
}))

onMounted(() => {
  if (typeof navigator !== 'undefined' && APPLE_PLATFORM.test(navigator.platform))
    shortcut.value = '⌘'

  // The closed shapes are as wide as their content, measured off-screen.
  const measure = () => {
    size.value = {
      idle: idleSizer.value?.offsetWidth ?? 120,
      sent: sentSizer.value?.offsetWidth ?? 100,
    }
  }
  measure()
  const observer = new ResizeObserver(measure)
  if (idleSizer.value)
    observer.observe(idleSizer.value)
  if (sentSizer.value)
    observer.observe(sentSizer.value)
  stopObserving = () => observer.disconnect()
})

// Focus follows the shape: into the field on open, back to the button after.
watch(phase, (next) => {
  if (next === 'open') {
    textareaRef.value?.focus({ preventScroll: true })
    wasOpen = true
  }
  else if (next === 'idle' && wasOpen) {
    wasOpen = false
    // Found by query, as upstream does: the button lives inside AnimatePresence.
    rootRef.value
      ?.querySelector<HTMLButtonElement>('button[aria-haspopup]')
      ?.focus({ preventScroll: true })
  }
}, { flush: 'post' })

watch(phase, (next, _prev, onCleanup) => {
  if (next !== 'sent')
    return
  const timer = window.setTimeout(() => {
    phase.value = 'idle'
  }, SENT_FOR)
  onCleanup(() => window.clearTimeout(timer))
})

watch(phase, (next, _prev, onCleanup) => {
  if (next !== 'open')
    return
  const close = (event: PointerEvent) => {
    if (!rootRef.value?.contains(event.target as Node))
      phase.value = 'idle'
  }
  document.addEventListener('pointerdown', close)
  onCleanup(() => document.removeEventListener('pointerdown', close))
})

async function submit() {
  const text = value.value.trim()
  if (!text || phase.value !== 'open')
    return
  phase.value = 'sending'
  try {
    await props.onSubmit(text)
    value.value = ''
    phase.value = 'sent'
  }
  catch {
    phase.value = 'open'
  }
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && phase.value === 'open') {
    event.stopPropagation()
    phase.value = 'idle'
  }
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    submit()
  }
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <LayoutGroup :id="id">
      <div
        v-bind="$attrs"
        ref="root"
        :class="cn('relative inline-block align-top', props.class)"
        :style="{ height: `${BUTTON_HEIGHT}px` }"
      >
        <!-- Off-screen copies that give the closed shapes their widths. -->
        <span
          ref="idleSizer"
          aria-hidden="true"
          class="pointer-events-none invisible absolute flex items-center gap-2 whitespace-nowrap px-3.5 font-medium text-sm"
        >
          <span class="size-4" />
          {{ label }}
        </span>
        <span
          ref="sentSizer"
          aria-hidden="true"
          class="pointer-events-none invisible absolute flex items-center gap-2 whitespace-nowrap px-3.5 font-medium text-sm"
        >
          <span class="size-4" />
          {{ sentLabel }}
        </span>
        <!-- Keeps the inline box button-sized while the panel floats over the page. -->
        <span
          aria-hidden="true"
          class="invisible block"
          :style="{ width: `${size?.idle ?? 120}px` }"
        />
        <motion.div
          :animate="animateTo"
          :class="cn(
            'absolute top-0 z-20 overflow-hidden border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100',
            align === 'start' ? 'left-0' : 'right-0',
            expanded
              ? 'shadow-xl shadow-zinc-950/10 dark:shadow-black/40'
              : 'shadow-sm shadow-zinc-950/5',
            // The shell clips the button, so its focus ring is drawn here.
            phase === 'idle'
              && 'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-500 has-[:focus-visible]:ring-offset-2 dark:has-[:focus-visible]:ring-zinc-400 dark:has-[:focus-visible]:ring-offset-zinc-950',
          )"
          :initial="false"
          :transition="MORPH"
          @keydown="handleKeyDown"
        >
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.button
              v-if="phase === 'idle'"
              key="idle"
              :animate="{ opacity: 1 }"
              :aria-expanded="false"
              aria-haspopup="dialog"
              class="flex h-[34px] items-center gap-2 whitespace-nowrap px-3.5 font-medium text-sm transition-colors duration-150 hover:bg-zinc-50 focus-visible:outline-none active:bg-zinc-100 dark:active:bg-zinc-700 dark:hover:bg-zinc-800"
              :exit="{ opacity: 0, transition: { duration: 0.1 } }"
              :initial="{ opacity: 0 }"
              :transition="FADE"
              type="button"
              @click="phase = 'open'"
            >
              <motion.span class="text-zinc-500 dark:text-zinc-400" layout-id="icon">
                <slot name="icon">
                  <template v-if="icon">
                    {{ icon }}
                  </template>
                  <svg v-else aria-hidden="true" class="size-4" fill="none" viewBox="0 0 16 16">
                    <path d="M2.75 4.25a1.5 1.5 0 0 1 1.5-1.5h7.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H7l-2.75 2.5v-2.5a1.5 1.5 0 0 1-1.5-1.5v-5Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.4" />
                  </svg>
                </slot>
              </motion.span>
              <motion.span layout-id="label">
                {{ label }}
              </motion.span>
            </motion.button>

            <motion.form
              v-if="expanded"
              key="open"
              :animate="{ opacity: 1 }"
              :aria-label="label"
              class="flex flex-col"
              :exit="{ opacity: 0, transition: { duration: 0.1 } }"
              :initial="{ opacity: 0 }"
              :style="{ width: `${width - 2}px` }"
              :transition="FADE"
              @submit.prevent="submit"
            >
              <div class="flex items-center gap-2 px-3.5 pt-2.5 font-medium text-sm">
                <motion.span class="text-zinc-500 dark:text-zinc-400" layout-id="icon">
                  <slot name="icon">
                    <template v-if="icon">
                      {{ icon }}
                    </template>
                    <svg v-else aria-hidden="true" class="size-4" fill="none" viewBox="0 0 16 16">
                      <path d="M2.75 4.25a1.5 1.5 0 0 1 1.5-1.5h7.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H7l-2.75 2.5v-2.5a1.5 1.5 0 0 1-1.5-1.5v-5Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.4" />
                    </svg>
                  </slot>
                </motion.span>
                <motion.span layout-id="label">
                  {{ label }}
                </motion.span>
              </div>
              <motion.div
                :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
                class="flex flex-col"
                :initial="{ opacity: 0, y: 4, filter: 'blur(4px)' }"
                :transition="{ ...FADE, delay: 0.08 }"
              >
                <!-- eslint-disable-next-line vue-a11y/label-has-for -- the control's id is bound, which the rule cannot see -->
                <label class="sr-only" :for="`${id}-text`">
                  {{ placeholder }}
                </label>
                <textarea
                  :id="`${id}-text`"
                  ref="textarea"
                  v-model="value"
                  class="h-28 w-full resize-none bg-transparent px-3.5 pt-2 text-sm text-zinc-900 leading-relaxed outline-none placeholder:text-zinc-400 disabled:opacity-60 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  :disabled="phase === 'sending'"
                  :placeholder="placeholder"
                />
                <div class="flex items-center justify-between gap-3 border-zinc-100 border-t bg-zinc-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/40">
                  <span class="flex items-center gap-1 text-xs text-zinc-400 dark:text-zinc-500">
                    <kbd class="rounded border border-zinc-200 bg-white px-1 font-sans text-[11px] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">{{ shortcut }}</kbd>
                    <kbd class="rounded border border-zinc-200 bg-white px-1 font-sans text-[11px] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">↵</kbd>
                    <span class="ml-1">to send</span>
                  </span>
                  <button
                    class="flex h-7 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 font-medium text-white text-xs transition-colors duration-150 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 dark:bg-white dark:text-zinc-900 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400 dark:hover:bg-zinc-200"
                    :disabled="!value.trim() || phase === 'sending'"
                    type="submit"
                  >
                    <svg v-if="phase === 'sending'" aria-hidden="true" class="size-3.5 animate-spin motion-reduce:animate-none" fill="none" viewBox="0 0 16 16">
                      <circle cx="8" cy="8" r="6" stroke="currentColor" stroke-opacity="0.25" stroke-width="2" />
                      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" stroke-linecap="round" stroke-width="2" />
                    </svg>
                    {{ phase === 'sending' ? 'Sending' : 'Send' }}
                  </button>
                </div>
              </motion.div>
            </motion.form>

            <motion.div
              v-if="phase === 'sent'"
              key="sent"
              :animate="{ opacity: 1, filter: 'blur(0px)' }"
              class="flex h-[34px] items-center gap-2 whitespace-nowrap px-3.5 font-medium text-sm"
              :exit="{ opacity: 0, transition: { duration: 0.1 } }"
              :initial="{ opacity: 0, filter: 'blur(4px)' }"
              role="status"
              :transition="{ ...FADE, delay: 0.1 }"
            >
              <svg aria-hidden="true" class="size-4 text-emerald-500" fill="none" viewBox="0 0 16 16">
                <circle cx="8" cy="8" fill="currentColor" opacity="0.15" r="8" />
                <motion.path
                  tabindex="-1"
                  :animate="{ pathLength: 1 }"
                  d="M4.75 8.25 7 10.5l4.25-4.75"
                  :initial="{ pathLength: 0 }"
                  stroke="currentColor"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.75"
                  :transition="{ duration: 0.3, ease: [0.23, 1, 0.32, 1], delay: 0.2 }"
                />
              </svg>
              {{ sentLabel }}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </LayoutGroup>
  </MotionConfig>
</template>
