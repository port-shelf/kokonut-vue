<!--
  AI Prompt：带模型菜单、独立 Effort 控制、可拖入或粘贴的文件、/ 命令菜单和回复时的 Stop 按钮的 AI 对话输入框。
  移植自 Kokonut UI 的 ai-prompt（https://kokonutui.com/docs/ai/ai-prompt，MIT）。
-->
<script setup lang="ts">
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { PromptAttachment, PromptCommand, PromptModel, PromptSubmitOptions } from '.'
import { ArrowUp, Check, ChevronDown, Plus, Slash, X } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef } from 'vue'
import { useAutoResizeTextarea } from '@/registry/kokonut-vue/composables/useAutoResizeTextarea'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/registry/kokonut-vue/ui/dropdown-menu'
import { Textarea } from '@/registry/kokonut-vue/ui/textarea'
import AttachmentChip from './AttachmentChip.vue'
import { DEFAULT_COMMANDS, DEFAULT_MODELS } from './defaults'
import EffortBars from './EffortBars.vue'
import ModelIcon from './ModelIcon.vue'

export interface AiPromptProps {
  /** Models offered in the model menu, in display order. */
  models?: PromptModel[]
  /** Name of the model selected at first. */
  defaultModel?: string
  /** Placeholder of the message box while no reply is in progress. */
  placeholder?: string
  /** One line above the box, e.g. a promo. Pass "" to hide the header. */
  headerText?: string
  /** Label of the header button, which switches to `promotedModel`. */
  headerAction?: string
  /** The model the header talks about; its icon leads the header. */
  promotedModel?: string
  /**
   * Sends the message. Return a promise to show the Stop button until it
   * settles; `signal` aborts when the user presses Stop. Without it, the
   * component plays a short pretend reply so the demo feels alive.
   */
  onSubmit?: (value: string, model: string, options: PromptSubmitOptions) => unknown
  /** Shown when the message starts with "/". Pass [] to turn the menu off. */
  commands?: PromptCommand[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AiPromptProps>(), {
  models: () => DEFAULT_MODELS,
  defaultModel: 'Claude Opus 5.5',
  placeholder: 'Ask anything. Type / for commands',
  headerText: 'Claude Fable 5.1 is free this weekend',
  headerAction: 'Try it',
  promotedModel: 'Claude Fable 5.1',
  commands: () => DEFAULT_COMMANDS,
})

const emit = defineEmits<{
  /** Called when the user presses Stop while a reply is in progress. */
  stop: []
  /** Called with the files picked, dropped or pasted into the prompt. */
  attach: [files: FileList | File[]]
}>()

/** Hints for the usual effort names; other names show without one. */
const EFFORT_HINTS: Record<string, string> = {
  Minimal: 'Skips reasoning almost entirely',
  Low: 'Answers right away',
  Medium: 'Thinks briefly first',
  High: 'Thinks longer on hard problems',
  Max: 'No limit on thinking',
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const DEMO_REPLY_MS = 2400
const WHITESPACE = /\s/

const GHOST_BUTTON = cn(
  'flex h-8 items-center gap-1.5 rounded-full px-2.5 text-black/70 text-xs dark:text-white/70',
  'hover:bg-black/5 hover:text-black data-[state=open]:bg-black/5 data-[state=open]:text-black',
  'dark:data-[state=open]:bg-white/10 dark:data-[state=open]:text-white dark:hover:bg-white/10 dark:hover:text-white',
  'transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-500/60',
)

const MENU_PANEL = 'origin-(--reka-dropdown-menu-content-transform-origin) rounded-xl border-black/10 bg-white p-1 text-inherit shadow-[0_8px_24px_-8px_rgb(0_0_0/0.18)] dark:border-white/10 dark:bg-zinc-900'

const FACE = 'absolute inset-0 flex items-center justify-center transition-[opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]'

const effortsOf = (model: PromptModel | undefined): string[] => model?.efforts ?? []

function startEffort(model: PromptModel | undefined): string | null {
  const efforts = effortsOf(model)
  if (efforts.length === 0)
    return null
  return model?.defaultEffort && efforts.includes(model.defaultEffort)
    ? model.defaultEffort
    : (efforts.at(-1) ?? null)
}

/**
 * The effort to keep when switching models: the same level if the new model
 * has it, otherwise the one at the same height on its scale.
 */
function carryEffort(from: PromptModel | undefined, to: PromptModel, effort: string | null): string | null {
  const next = effortsOf(to)
  if (next.length === 0)
    return null
  if (effort && next.includes(effort))
    return effort
  const previous = effortsOf(from)
  if (!effort || previous.length < 2)
    return startEffort(to)
  const share = previous.indexOf(effort) / (previous.length - 1)
  return next[Math.round(share * (next.length - 1))] ?? startEffort(to)
}

function waitFor(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const id = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(id)
      resolve()
    }, { once: true })
  })
}

const value = ref('')
const command = ref<PromptCommand | null>(null)
const menuIndex = ref(0)
const menuDismissed = ref(false)
const menuId = useId()
const textareaId = useId()
const attachments = ref<PromptAttachment[]>([])
const responding = ref(false)
const isDragging = ref(false)
let abortController: AbortController | null = null
let nextId = 0
// The last message sent, for ↑ in an empty prompt (as in a terminal).
let lastSent = ''
const shouldReduceMotion = useReducedMotion()

const textarea = useTemplateRef<ComponentPublicInstance>('textarea')
const { adjustHeight } = useAutoResizeTextarea(
  () => textarea.value?.$el as HTMLTextAreaElement | undefined,
  { minHeight: 56, maxHeight: 280 },
)
const focusTextarea = (): void => (textarea.value?.$el as HTMLTextAreaElement | undefined)?.focus()

// A default that is not in `models` would show a model the menu can't pick.
const selectedModel = ref(
  props.models.some(m => m.name === props.defaultModel)
    ? props.defaultModel
    : (props.models[0]?.name ?? props.defaultModel),
)
const currentModel = computed(() => props.models.find(m => m.name === selectedModel.value))
const effort = ref(startEffort(currentModel.value))
const efforts = computed(() => effortsOf(currentModel.value))

onBeforeUnmount(() => abortController?.abort())

function pickModel(next: PromptModel): void {
  effort.value = carryEffort(currentModel.value, next, effort.value)
  selectedModel.value = next.name
}

function addFiles(files: FileList | File[]): void {
  const list = Array.from(files)
  if (list.length === 0)
    return
  emit('attach', files)
  attachments.value = [
    ...attachments.value,
    ...list.map((file) => {
      nextId += 1
      return { id: `attachment-${nextId}`, file }
    }),
  ]
}

function removeAttachment(id: string): void {
  attachments.value = attachments.value.filter(a => a.id !== id)
  focusTextarea()
}

// "/" at the very start opens the menu; the text after it filters it.
const slashQuery = computed(() =>
  !command.value && value.value.startsWith('/') && !WHITESPACE.test(value.value)
    ? value.value.slice(1).toLowerCase()
    : null,
)
const matches = computed(() =>
  slashQuery.value === null
    ? []
    : props.commands.filter(c => c.label.toLowerCase().includes(slashQuery.value as string)),
)
const menuOpen = computed(() => matches.value.length > 0 && !menuDismissed.value)
const activeIndex = computed(() => Math.min(menuIndex.value, matches.value.length - 1))

function pickCommand(picked: PromptCommand): void {
  command.value = picked
  value.value = ''
  menuIndex.value = 0
  adjustHeight(true)
  focusTextarea()
}

function removeCommand(): void {
  command.value = null
  focusTextarea()
}

/** Splits a label around the part the user has typed after "/", so it can be bolded. */
function splitLabel(label: string): [string, string, string] | null {
  const query = slashQuery.value
  const start = query ? label.toLowerCase().indexOf(query) : -1
  if (!query || start < 0)
    return null
  const end = start + query.length
  return [label.slice(0, start), label.slice(start, end), label.slice(end)]
}

// A dropped screenshot with no text is still a message.
const canSend = computed(() => (value.value.trim().length > 0 || attachments.value.length > 0) && !responding.value)

async function submit(): Promise<void> {
  if (!canSend.value)
    return
  const controller = new AbortController()
  abortController = controller
  const files = attachments.value.map(a => a.file)
  const sentCommand = command.value
  const sentValue = value.value
  lastSent = sentValue
  value.value = ''
  attachments.value = []
  command.value = null
  adjustHeight(true)
  responding.value = true
  try {
    await (props.onSubmit
      ? props.onSubmit(sentValue, selectedModel.value, {
          effort: effort.value,
          files,
          signal: controller.signal,
          command: sentCommand,
        })
      : waitFor(DEMO_REPLY_MS, controller.signal))
  }
  finally {
    if (abortController === controller) {
      abortController = null
      responding.value = false
    }
  }
}

function stop(): void {
  abortController?.abort()
  abortController = null
  responding.value = false
  emit('stop')
  focusTextarea()
}

function onInput(next: string | number): void {
  value.value = String(next)
  menuDismissed.value = false
  menuIndex.value = 0
  adjustHeight()
}

function handleMenuKey(e: KeyboardEvent): boolean {
  const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key]
  if (step) {
    e.preventDefault()
    menuIndex.value = (activeIndex.value + step + matches.value.length) % matches.value.length
    return true
  }
  if (e.key === 'Enter' || e.key === 'Tab') {
    e.preventDefault()
    pickCommand(matches.value[activeIndex.value])
    return true
  }
  if (e.key === 'Escape') {
    e.preventDefault()
    menuDismissed.value = true
    return true
  }
  return false
}

// ↑ in an empty prompt brings the last message back to edit.
function recallLast(): void {
  value.value = lastSent
  // After Vue writes the value: grow to fit, caret at the end.
  nextTick(() => requestAnimationFrame(() => {
    const el = textarea.value?.$el as HTMLTextAreaElement | undefined
    adjustHeight()
    el?.setSelectionRange(el.value.length, el.value.length)
  }))
}

function handleEmptyKey(e: KeyboardEvent): boolean {
  if (e.key === 'ArrowUp' && lastSent) {
    e.preventDefault()
    recallLast()
    return true
  }
  // Backspace in an empty prompt takes the command off first.
  if (e.key === 'Backspace' && command.value) {
    e.preventDefault()
    command.value = null
    return true
  }
  return false
}

function handleKeyDown(e: KeyboardEvent): void {
  // Enter during IME composition confirms the candidate; it must not submit.
  if (e.isComposing)
    return
  if (menuOpen.value && handleMenuKey(e))
    return
  if (value.value === '' && handleEmptyKey(e))
    return
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submit()
  }
  else if (e.key === 'Escape' && responding.value) {
    e.preventDefault()
    stop()
  }
}

function onPaste(e: ClipboardEvent): void {
  if (e.clipboardData && e.clipboardData.files.length > 0) {
    e.preventDefault()
    addFiles(e.clipboardData.files)
  }
}

const hasFiles = (e: DragEvent): boolean => Array.from(e.dataTransfer?.types ?? []).includes('Files')

function onDragOver(e: DragEvent): void {
  if (hasFiles(e)) {
    e.preventDefault()
    isDragging.value = true
  }
}

function onDragLeave(e: DragEvent): void {
  if (!(e.currentTarget as Node).contains(e.relatedTarget as Node | null))
    isDragging.value = false
}

function onDrop(e: DragEvent): void {
  if (!hasFiles(e))
    return
  e.preventDefault()
  isDragging.value = false
  if (e.dataTransfer)
    addFiles(e.dataTransfer.files)
}

function onFileChange(e: Event): void {
  const input = e.target as HTMLInputElement
  if (input.files?.length)
    addFiles(input.files)
  // Cleared so picking the same file again still fires.
  input.value = ''
}

function onPromoAction(): void {
  const promoted = props.models.find(m => m.name === props.promotedModel)
  if (promoted)
    pickModel(promoted)
  focusTextarea()
}

const hasTray = computed(() => attachments.value.length > 0 || command.value !== null)
const canSwitch = computed(() => props.models.some(m => m.name === props.promotedModel))
const inUse = computed(() => selectedModel.value === props.promotedModel)
</script>

<template>
  <div :class="cn('w-full max-w-lg py-4', props.class)">
    <div class="rounded-[22px] bg-black/[0.04] p-1 dark:bg-white/[0.04]">
      <div v-if="headerText" class="flex h-9 items-center gap-2 pr-1.5 pl-3 text-xs">
        <span class="flex size-3.5 shrink-0 items-center justify-center text-black dark:text-white [&_svg]:size-3.5">
          <ModelIcon :model="promotedModel" />
        </span>
        <p class="min-w-0 flex-1 truncate text-black/60 dark:text-white/60">
          {{ headerText }}
        </p>
        <button
          v-if="headerAction && canSwitch"
          :class="cn(
            'flex h-6 shrink-0 items-center gap-1 rounded-full px-2 font-medium',
            'transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
            'focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-blue-500',
            inUse
              ? 'text-black/40 dark:text-white/40'
              : 'text-black hover:bg-black/5 dark:text-white dark:hover:bg-white/10',
          )"
          :disabled="inUse"
          type="button"
          @click="onPromoAction"
        >
          <template v-if="inUse">
            <Check aria-hidden="true" class="size-3" />
            In use
          </template>
          <template v-else>
            {{ headerAction }}
          </template>
        </button>
      </div>

      <!-- Drop target for files; keyboard users have the attach button. -->
      <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
      <div
        :class="cn(
          'relative flex flex-col rounded-[18px] bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
          'shadow-[0_1px_2px_rgb(0_0_0/0.04),0_6px_20px_-10px_rgb(0_0_0/0.12)]',
          'transition-shadow duration-150 has-[textarea:focus-visible]:ring-black/20 dark:has-[textarea:focus-visible]:ring-white/25',
          isDragging && 'ring-blue-500/60 dark:ring-blue-400/60',
        )"
        @dragleave="onDragLeave"
        @dragover="onDragOver"
        @drop="onDrop"
      >
        <AnimatePresence :initial="false">
          <motion.div
            v-if="hasTray"
            key="tray"
            :animate="{ height: 'auto', opacity: 1 }"
            class="overflow-hidden"
            :exit="{ height: 0, opacity: 0 }"
            :initial="{ height: 0, opacity: 0 }"
            :transition="{ duration: shouldReduceMotion ? 0 : 0.2, ease: EASE_OUT }"
          >
            <ul aria-label="Attachments" class="flex flex-wrap gap-2 px-3 pt-3">
              <AnimatePresence :initial="false" mode="popLayout">
                <motion.li
                  v-if="command"
                  :key="`command-${command.id}`"
                  :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
                  class="flex h-11 items-center gap-1.5 rounded-xl bg-blue-500/10 pr-1.5 pl-2.5 text-sm text-blue-600 dark:text-blue-400"
                  :exit="{ opacity: 0, filter: 'blur(2px)', transition: { duration: 0.12, ease: EASE_OUT } }"
                  :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
                  layout="position"
                  :transition="{ duration: 0.2, ease: EASE_OUT }"
                >
                  <span aria-hidden="true" class="opacity-60">
                    /
                  </span>
                  {{ command.label }}
                  <button
                    :aria-label="`Remove ${command.label} command`"
                    class="flex size-6 items-center justify-center rounded-full transition-colors duration-150 hover:bg-blue-500/10 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-blue-500"
                    type="button"
                    @click="removeCommand"
                  >
                    <X aria-hidden="true" class="size-3.5" />
                  </button>
                </motion.li>
                <AttachmentChip
                  v-for="attachment in attachments"
                  :key="attachment.id"
                  :attachment="attachment"
                  @remove="removeAttachment(attachment.id)"
                />
              </AnimatePresence>
            </ul>
          </motion.div>
        </AnimatePresence>
        <!-- eslint-disable-next-line vue-a11y/label-has-for -->
        <label class="sr-only" :for="textareaId">
          Message
        </label>
        <AnimatePresence>
          <!-- Opened by typing, so it only fades: nothing travels between the keystroke and the list. -->
          <motion.div
            v-if="menuOpen"
            key="commands"
            :animate="{ opacity: 1 }"
            class="absolute inset-x-0 bottom-full z-10 mb-2 rounded-xl bg-white p-1 shadow-[0_8px_24px_-8px_rgb(0_0_0/0.18)] ring-1 ring-black/10 dark:bg-zinc-900 dark:ring-white/10"
            :exit="{ opacity: 0, transition: { duration: 0.08 } }"
            :initial="{ opacity: 0 }"
            :transition="{ duration: 0.12, ease: EASE_OUT }"
          >
            <!-- The highlight follows the keyboard instantly, without a transition. -->
            <div :id="menuId" aria-label="Commands" role="listbox">
              <!-- Options are driven from the textarea with the arrow keys. -->
              <!-- eslint-disable-next-line vue-a11y/click-events-have-key-events, vue-a11y/interactive-supports-focus -->
              <div
                v-for="(item, i) in matches"
                :id="`${menuId}-${item.id}`"
                :key="item.id"
                :aria-selected="i === activeIndex"
                :class="cn(
                  'flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2',
                  i === activeIndex && 'bg-black/5 dark:bg-white/10',
                )"
                role="option"
                :tabindex="-1"
                @click="pickCommand(item)"
                @mousedown.prevent
                @pointermove="menuIndex = i"
              >
                <span class="flex size-6 shrink-0 items-center justify-center text-black/50 dark:text-white/60 [&_svg]:size-4">
                  <component :is="item.icon ?? Slash" />
                </span>
                <span class="shrink-0 text-sm text-black/80 dark:text-white/80">
                  <template v-if="splitLabel(item.label)">
                    {{ splitLabel(item.label)![0] }}<span class="font-medium text-black dark:text-white">{{ splitLabel(item.label)![1] }}</span>{{ splitLabel(item.label)![2] }}
                  </template>
                  <template v-else>
                    {{ item.label }}
                  </template>
                </span>
                <span v-if="item.description" class="min-w-0 truncate text-xs text-black/40 dark:text-white/40">
                  {{ item.description }}
                </span>
              </div>
            </div>
            <div class="mt-1 flex items-center gap-3 border-t border-black/5 px-2 pt-1.5 pb-1 text-[11px] text-black/40 dark:border-white/5 dark:text-white/40">
              <span class="flex items-center gap-1">
                <kbd class="inline-flex h-4 min-w-4 items-center justify-center rounded bg-black/5 px-1 font-sans text-[10px] text-black/60 dark:bg-white/10 dark:text-white/60">↑</kbd>
                <kbd class="inline-flex h-4 min-w-4 items-center justify-center rounded bg-black/5 px-1 font-sans text-[10px] text-black/60 dark:bg-white/10 dark:text-white/60">↓</kbd>
                to move
              </span>
              <span class="flex items-center gap-1">
                <kbd class="inline-flex h-4 min-w-4 items-center justify-center rounded bg-black/5 px-1 font-sans text-[10px] text-black/60 dark:bg-white/10 dark:text-white/60">↵</kbd>
                to pick
              </span>
              <span class="flex items-center gap-1">
                <kbd class="inline-flex h-4 min-w-4 items-center justify-center rounded bg-black/5 px-1 font-sans text-[10px] text-black/60 dark:bg-white/10 dark:text-white/60">esc</kbd>
                to close
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
        <!--
          shadow-none and md:text-[15px] beat the shadow-xs and md:text-sm of the shadcn Textarea.
          Touch screens get 16px so iOS does not zoom into the field on focus.
          No aria-expanded: a textbox does not support it. The menu is announced through aria-controls and the active option.
        -->
        <Textarea
          :id="textareaId"
          ref="textarea"
          :aria-activedescendant="menuOpen ? `${menuId}-${matches[activeIndex].id}` : undefined"
          aria-autocomplete="list"
          :aria-controls="menuOpen ? menuId : undefined"
          class="min-h-[56px] w-full resize-none rounded-none border-none bg-transparent px-4 pt-3.5 pb-1 text-[15px] leading-relaxed text-black caret-orange-500 shadow-none placeholder:text-black/35 focus-visible:ring-0 focus-visible:ring-offset-0 md:text-[15px] dark:bg-transparent dark:text-white dark:caret-orange-400 dark:placeholder:text-white/35 [@media(pointer:coarse)]:text-base"
          :model-value="value"
          :placeholder="responding ? 'Replying… Esc to stop, or keep typing' : placeholder"
          @blur="menuDismissed = true"
          @focus="menuDismissed = false"
          @keydown="handleKeyDown"
          @paste="onPaste"
          @update:model-value="onInput"
        />

        <div class="flex items-center gap-1 px-2.5 pt-1 pb-2.5">
          <!-- eslint-disable-next-line vue-a11y/label-has-for -->
          <label
            :class="cn(
              'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full ring-1 ring-black/10 dark:ring-white/15',
              'text-black/60 hover:bg-black/5 hover:text-black dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white',
              'has-focus-visible:ring-2 has-focus-visible:ring-blue-500 dark:has-focus-visible:ring-blue-500',
              'transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
            )"
            title="Attach files, or drop or paste them"
          >
            <input
              aria-label="Attach files"
              class="sr-only"
              multiple
              type="file"
              @change="onFileChange"
            >
            <Plus aria-hidden="true" class="size-4" />
          </label>

          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <button :class="cn(GHOST_BUTTON, 'group pr-2')" type="button">
                <span class="flex items-center [&_svg]:size-3.5">
                  <ModelIcon :model="selectedModel" />
                </span>
                <!-- Only the name swaps; the chevron stays put. -->
                <span class="relative inline-grid">
                  <AnimatePresence :initial="false" mode="popLayout">
                    <motion.span
                      :key="selectedModel"
                      :animate="{ opacity: 1, filter: 'blur(0px)' }"
                      class="col-start-1 row-start-1 font-medium whitespace-nowrap"
                      :exit="{ opacity: 0, filter: 'blur(2px)' }"
                      :initial="{ opacity: 0, filter: 'blur(2px)' }"
                      :transition="{ duration: 0.15, ease: EASE_OUT }"
                    >
                      {{ selectedModel }}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  class="size-3 opacity-50 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[state=open]:rotate-180"
                />
              </button>
            </DropdownMenuTrigger>
            <!-- Opens upward, as the prompt sits at the bottom of a chat, and grows out of its trigger. -->
            <DropdownMenuContent align="start" :class="cn(MENU_PANEL, 'w-72')" side="top" :side-offset="8">
              <DropdownMenuLabel class="px-2 pt-1.5 pb-1 text-[11px] font-normal text-black/40 dark:text-white/40">
                Model
              </DropdownMenuLabel>
              <DropdownMenuItem
                v-for="model in models"
                :key="model.name"
                class="flex items-center gap-2.5 rounded-lg px-2 py-1.5"
                @select="pickModel(model)"
              >
                <span class="flex size-4 shrink-0 items-center justify-center [&_svg]:size-3.5">
                  <ModelIcon :model="model.name" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-xs text-black dark:text-white">
                    {{ model.name }}
                  </span>
                  <span v-if="model.description" class="block truncate text-[11px] text-black/45 dark:text-white/45">
                    {{ model.description }}
                  </span>
                </span>
                <Check
                  aria-hidden="true"
                  :class="cn('size-3.5 shrink-0 text-black dark:text-white', model.name !== selectedModel && 'invisible')"
                />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <!-- How hard the model thinks. A separate control from the model, so it can be turned up for one hard question without opening the model list. -->
          <DropdownMenu v-if="efforts.length > 0 && effort">
            <DropdownMenuTrigger as-child>
              <button :aria-label="`Effort: ${effort}. Change`" :class="GHOST_BUTTON" type="button">
                <EffortBars :count="efforts.length" :level="Math.max(0, efforts.indexOf(effort))" />
                <span class="tabular-nums">{{ effort }}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" :class="cn(MENU_PANEL, 'w-60')" side="top" :side-offset="8">
              <DropdownMenuLabel class="px-2 pt-1.5 pb-1 text-[11px] font-normal text-black/40 dark:text-white/40">
                Effort
              </DropdownMenuLabel>
              <!-- Highest first, so the list reads like the bars: up is more. -->
              <DropdownMenuRadioGroup :model-value="effort" @update:model-value="effort = String($event)">
                <DropdownMenuRadioItem
                  v-for="item in [...efforts].reverse()"
                  :key="item"
                  class="flex items-center gap-2.5 rounded-lg py-1.5 pr-2 pl-2 [&>span:first-child]:hidden"
                  :value="item"
                >
                  <EffortBars :count="efforts.length" :level="efforts.indexOf(item)" />
                  <span class="min-w-0 flex-1">
                    <span class="block text-xs text-black dark:text-white">
                      {{ item }}
                    </span>
                    <span v-if="EFFORT_HINTS[item]" class="block truncate text-[11px] text-black/45 dark:text-white/45">
                      {{ EFFORT_HINTS[item] }}
                    </span>
                  </span>
                  <Check
                    aria-hidden="true"
                    :class="cn('size-3.5 shrink-0 text-black dark:text-white', item !== effort && 'invisible')"
                  />
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <div class="flex-1" />

          <!-- Fills in once there is something to send, so the button says "ready" before it is pressed. Stop keeps the same fill. One button with two faces. The faces crossfade with a little blur, so Send turning into Stop reads as the same control changing state. -->
          <button
            :aria-label="responding ? 'Stop response' : 'Send message'"
            :class="cn(
              'relative size-8 shrink-0 rounded-full',
              'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-500/60',
              'transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
              responding || canSend
                ? 'bg-black text-white hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/85'
                : 'bg-black/5 text-black/30 dark:bg-white/10 dark:text-white/30',
            )"
            :disabled="!(responding || canSend)"
            type="button"
            @click="responding ? stop() : submit()"
          >
            <span aria-hidden="true" :class="cn(FACE, responding ? 'opacity-0 blur-[2px]' : 'opacity-100 blur-0')">
              <ArrowUp class="size-4" :stroke-width="2.25" />
            </span>
            <span aria-hidden="true" :class="cn(FACE, responding ? 'opacity-100 blur-0' : 'opacity-0 blur-[2px]')">
              <span class="size-2.5 rounded-[2px] bg-current" />
            </span>
          </button>
        </div>

        <!-- Shown while files are dragged over the prompt. -->
        <div
          aria-hidden="true"
          :class="cn(
            'pointer-events-none absolute inset-0 flex items-center justify-center rounded-[18px] border border-dashed border-blue-500/50 bg-white/85 text-xs text-blue-600 transition-opacity duration-150 dark:bg-zinc-900/85 dark:text-blue-400',
            isDragging ? 'opacity-100' : 'opacity-0',
          )"
        >
          Drop files to attach
        </div>
      </div>
    </div>
  </div>
</template>
