<!--
  AI Input Search：带 Tools 菜单（浏览、深入调查、画图、跑代码、推理）、模型选择和实时 trace 的 AI 输入框，trace 会随读到的来源逐个叠出站点头像。
  移植自 Kokonut UI 的 ai-input-search（https://kokonutui.com/docs/ai/ai-input-search，MIT）。
-->
<script setup lang="ts">
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { SearchOptions, SearchSource, SearchTool } from '.'
import type { Phase } from './utils'
import { Plus } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import { useAutoResizeTextarea } from '@/registry/kokonut-vue/composables/useAutoResizeTextarea'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { Textarea } from '@/registry/kokonut-vue/ui/textarea'
import { DEFAULT_MODELS, DEFAULT_TOOLS } from './defaults'
import FileChip from './FileChip.vue'
import ModelMenu from './ModelMenu.vue'
import SendStopButton from './SendStopButton.vue'
import ToolHeader from './ToolHeader.vue'
import ToolPill from './ToolPill.vue'
import Trace from './Trace.vue'
import { demoRun, EASE_OUT, EASE_OUT_CSS, fileKey } from './utils'

export interface AiInputSearchProps {
  /** Placeholder of the message box while no tool with its own placeholder is picked. */
  placeholder?: string
  /** Tools offered in the Tools menu, in display order. */
  tools?: SearchTool[]
  /** Tool picked at first. Pass null to start with none. */
  defaultTool?: string | null
  /** Models offered in the model menu. */
  models?: string[]
  /** Model selected at first. */
  defaultModel?: string
  /**
   * Runs the request. Call `onSource` for each source as it is read, and
   * resolve when the answer is ready; `signal` aborts on Stop. Without it,
   * the component plays a pretend run so the demo feels alive.
   */
  onSearch?: (query: string, options: SearchOptions) => Promise<void> | void
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AiInputSearchProps>(), {
  placeholder: 'Ask anything, or type / for tools',
  tools: () => DEFAULT_TOOLS,
  defaultTool: 'browse',
  models: () => DEFAULT_MODELS,
  defaultModel: 'Sonnet 5.5',
})

const value = ref('')
const toolId = ref<string | null>(props.defaultTool)
const menuOpen = ref(false)
const model = ref(props.defaultModel)
const files = ref<File[]>([])
const remaining = ref<Record<string, number>>(
  Object.fromEntries(
    props.tools.flatMap(t => (t.limit === undefined ? [] : [[t.id, t.limit]])),
  ),
)
const phase = ref<Phase>('idle')
const runTool = ref<SearchTool | null>(null)
const sources = ref<SearchSource[]>([])
const elapsed = ref(0)
const expanded = ref(false)
let abortController: AbortController | null = null
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const listId = useId()

const textarea = useTemplateRef<ComponentPublicInstance>('textarea')
const { adjustHeight } = useAutoResizeTextarea(
  () => textarea.value?.$el as HTMLTextAreaElement | undefined,
  { minHeight: 56, maxHeight: 200 },
)
const focusTextarea = (): void => (textarea.value?.$el as HTMLTextAreaElement | undefined)?.focus()

const tool = computed(() => props.tools.find(t => t.id === toolId.value) ?? null)
const running = computed(() => phase.value === 'working')

onBeforeUnmount(() => abortController?.abort())

// The clock ticks only while a run is going, from zero each time.
watch(running, (isRunning, _, onCleanup) => {
  if (!isRunning)
    return
  const start = performance.now()
  const timer = setInterval(() => {
    elapsed.value = performance.now() - start
  }, 100)
  onCleanup(() => clearInterval(timer))
}, { flush: 'post' })

function pickTool(id: string | null): void {
  toolId.value = id
  focusTextarea()
}

// Menus hand focus back to the field, not their trigger, so typing carries on.
function backToField(event: Event): void {
  event.preventDefault()
  focusTextarea()
}

// A metered tool spends a run; at zero it drops off the box.
function spendRun(spent: SearchTool | null): void {
  const left = spent ? remaining.value[spent.id] : undefined
  if (!spent || left === undefined)
    return
  remaining.value = { ...remaining.value, [spent.id]: left - 1 }
  if (left - 1 <= 0)
    toolId.value = null
}

async function submit(): Promise<void> {
  const query = value.value.trim()
  if (!query || running.value)
    return
  const controller = new AbortController()
  abortController = controller
  const attached = files.value
  const current = tool.value
  value.value = ''
  files.value = []
  adjustHeight(true)
  sources.value = []
  elapsed.value = 0
  expanded.value = false
  runTool.value = current
  phase.value = 'working'

  spendRun(current)

  const onSource = (source: SearchSource): void => {
    if (controller.signal.aborted)
      return
    sources.value = [
      ...sources.value.filter(s => s.domain !== source.domain),
      source,
    ]
  }
  try {
    await (props.onSearch
      ? props.onSearch(query, {
          tool: current,
          model: model.value,
          files: attached,
          signal: controller.signal,
          onSource,
        })
      : demoRun(current, controller.signal, onSource))
    if (!controller.signal.aborted)
      phase.value = 'done'
  }
  catch {
    // Stopped: `stop` has already set the phase. Any other failure still
    // ends the run, so the clock and the Stop button don't hang.
    if (!controller.signal.aborted)
      phase.value = 'stopped'
  }
  finally {
    if (abortController === controller)
      abortController = null
  }
}

function stop(): void {
  abortController?.abort()
  abortController = null
  phase.value = 'stopped'
  focusTextarea()
}

// Mouse convenience: clicking the box around the field focuses it. Clicks
// on the controls keep their own behaviour.
function handleContainerClick(target: EventTarget | null): void {
  if (target instanceof Element && target.closest('button, [role=menu]'))
    return
  focusTextarea()
}

function onInput(next: string | number): void {
  value.value = String(next)
  adjustHeight()
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.isComposing)
    return
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submit()
  }
  else if (e.key === 'Escape' && running.value) {
    e.preventDefault()
    stop()
  }
  else if (e.key === '/' && value.value === '') {
    // "/" in an empty box opens the tools, keyboard first.
    e.preventDefault()
    menuOpen.value = true
  }
  else if (e.key === 'Backspace' && value.value === '' && toolId.value) {
    // Backspace in an empty box takes the chip off, as in a tag field.
    e.preventDefault()
    toolId.value = null
  }
}

function removeFile(file: File): void {
  files.value = files.value.filter(f => f !== file)
  // The chip leaves with its button; typing carries on in the field, as in AI Prompt.
  focusTextarea()
}

function onFileChange(e: Event): void {
  const input = e.target as HTMLInputElement
  const picked = Array.from(input.files ?? [])
  // The same file picked twice would share a chip key.
  files.value = [
    ...files.value,
    ...picked.filter(file => !files.value.some(f => fileKey(f) === fileKey(file))),
  ]
  input.value = ''
}

const canSubmit = computed(() => value.value.trim().length > 0 && !running.value)
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div :class="cn('mx-auto w-full max-w-lg py-4', props.class)">
      <!-- Pointer-only shortcut; the textarea and buttons inside are keyboard reachable. -->
      <!-- eslint-disable-next-line vue-a11y/click-events-have-key-events, vue-a11y/no-static-element-interactions -->
      <div
        class="relative w-full cursor-text rounded-[22px] bg-black/[0.04] p-1 text-left dark:bg-white/[0.04]"
        @click="handleContainerClick($event.target)"
      >
        <ToolHeader
          :left="tool ? remaining[tool.id] : undefined"
          :tool="tool"
          @open-tools="menuOpen = true"
        />
        <!-- Card on a soft frame, as in AI Prompt; the trace opens in the frame. -->
        <div
          :class="cn(
            'flex flex-col rounded-[18px] bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
            'shadow-[0_1px_2px_rgb(0_0_0/0.04),0_6px_20px_-10px_rgb(0_0_0/0.12)]',
            'transition-shadow duration-150 has-[textarea:focus-visible]:ring-black/50 dark:has-[textarea:focus-visible]:ring-white/40',
          )"
        >
          <AnimatePresence :initial="false">
            <motion.div
              v-if="files.length > 0"
              key="files"
              :animate="{ height: 'auto', opacity: 1 }"
              class="overflow-hidden"
              :exit="{ height: 0, opacity: 0 }"
              :initial="{ height: 0, opacity: 0 }"
              :transition="{ duration: 0.2, ease: EASE_OUT }"
            >
              <ul
                aria-label="Attached files"
                class="flex flex-wrap gap-1.5 px-3 pt-3"
              >
                <AnimatePresence :initial="false">
                  <FileChip
                    v-for="file in files"
                    :key="fileKey(file)"
                    :file="file"
                    @remove="removeFile(file)"
                  />
                </AnimatePresence>
              </ul>
            </motion.div>
          </AnimatePresence>

          <!--
            shadow-none and md:text-[15px] beat the shadow-xs and
            md:text-sm of the current shadcn Textarea. Touch screens get 16px so
            iOS does not zoom into the field on focus.
          -->
          <Textarea
            ref="textarea"
            aria-label="Message"
            class="min-h-[56px] w-full resize-none rounded-none border-none bg-transparent px-4 pt-3.5 pb-1 text-[15px] leading-relaxed text-black caret-sky-500 shadow-none placeholder:text-black/55 focus-visible:ring-0 focus-visible:ring-offset-0 md:text-[15px] dark:bg-transparent dark:text-white dark:caret-sky-400 dark:placeholder:text-white/50 [@media(pointer:coarse)]:text-base"
            :model-value="value"
            :placeholder="tool?.placeholder ?? placeholder"
            :style="tool?.color ? { caretColor: tool.color } : undefined"
            @keydown="onKeyDown"
            @update:model-value="onInput"
          />

          <div class="flex items-center gap-1 px-2.5 pt-1 pb-2.5">
            <button
              aria-label="Attach files"
              :class="cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full text-black/60 outline-hidden ring-1 ring-black/10 dark:text-white/60 dark:ring-white/15',
                'transition-[background-color,color] duration-150',
                EASE_OUT_CSS,
                'hover:bg-black/5 hover:text-black dark:hover:bg-white/10 dark:hover:text-white',
                'focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/40',
              )"
              type="button"
              @click="fileInput?.click()"
            >
              <Plus aria-hidden="true" class="size-4" />
            </button>
            <!-- Hidden (display: none): the Attach files button above opens it. -->
            <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
            <input
              ref="fileInput"
              class="hidden"
              multiple
              tabindex="-1"
              type="file"
              @change="onFileChange"
            >
            <ToolPill
              :open="menuOpen"
              :remaining="remaining"
              :tool="tool"
              :tools="tools"
              @close-auto-focus="backToField"
              @open-change="menuOpen = $event"
              @select="pickTool"
            />
            <div class="min-w-0 flex-1" />
            <ModelMenu
              :models="models"
              :selected="model"
              @close-auto-focus="backToField"
              @select="model = $event"
            />
            <SendStopButton
              :can-submit="canSubmit"
              :running="running"
              @stop="stop"
              @submit="submit"
            />
          </div>
        </div>
        <AnimatePresence :initial="false">
          <motion.div
            v-if="phase !== 'idle'"
            key="trace"
            :animate="{ height: 'auto', opacity: 1 }"
            class="overflow-hidden"
            :exit="{ height: 0, opacity: 0 }"
            :initial="{ height: 0, opacity: 0 }"
            :transition="{ duration: 0.2, ease: EASE_OUT }"
          >
            <div>
              <Trace
                :elapsed="elapsed"
                :expanded="expanded"
                :list-id="listId"
                :phase="phase"
                :sources="sources"
                :tool="runTool"
                @toggle="expanded = !expanded"
              />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
      <output aria-live="polite" class="sr-only">{{ phase === 'done' ? 'Done.' : '' }}{{ phase === 'stopped' ? 'Stopped.' : '' }}{{ phase === 'working' ? (runTool?.activity ?? 'Working.') : '' }}</output>
    </div>
  </MotionConfig>
</template>
