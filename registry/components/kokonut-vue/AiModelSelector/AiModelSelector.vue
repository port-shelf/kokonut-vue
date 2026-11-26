<!--
  AI Model Selector: pick a model and how hard it thinks, with a detent track for effort that reshapes for each model.
  Ported from Kokonut UI's ai-model-selector (https://kokonutui.com/docs/ai/ai-model-selector, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ModelOption, ModelSelection } from '.'
import { ChevronDown } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_MODELS } from './defaults'
import EffortGlyph from './EffortGlyph.vue'
import EffortTrack from './EffortTrack.vue'
import ModelMark from './ModelMark.vue'
import { carryEffort, EASE_OUT, effortIndex } from './utils'

export interface AiModelSelectorProps {
  /** The models to choose from. Defaults to a demo list. */
  models?: ModelOption[]
  /** Controlled selection. Pair with `@change`, or use `v-model:value`. */
  value?: ModelSelection
  /** Selection to start from when uncontrolled. */
  defaultValue?: ModelSelection
  /** Whether the panel starts open. */
  defaultOpen?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiModelSelectorProps>(), {
  models: () => DEMO_MODELS,
  value: undefined,
  defaultValue: undefined,
  defaultOpen: false,
})

const emit = defineEmits<{
  /** Called when the user picks a model or an effort. */
  'change': [value: ModelSelection]
  /** Same value as `change`, for `v-model:value`. */
  'update:value': [value: ModelSelection]
}>()

const first = computed(() => props.models[0])
const inner = ref<ModelSelection>(
  props.defaultValue ?? {
    model: first.value.id,
    effort: first.value.defaultEffort ?? first.value.efforts[0].id,
  },
)
const value = computed(() => props.value ?? inner.value)
const model = computed(() => props.models.find(item => item.id === value.value.model) ?? first.value)
const level = computed(() => effortIndex(model.value, value.value.effort))
const effort = computed(() => model.value.efforts[level.value])

const open = ref(props.defaultOpen)
const rootEl = useTemplateRef<HTMLDivElement>('root')
const triggerEl = useTemplateRef<HTMLButtonElement>('trigger')
const optionEls = new Map<number, HTMLButtonElement>()
const panelId = useId()
const effortLabelId = useId()

function optionRef(index: number) {
  return (node: unknown): void => {
    if (node instanceof HTMLButtonElement) {
      optionEls.set(index, node)
    }
    else {
      optionEls.delete(index)
    }
  }
}

function commit(next: ModelSelection): void {
  if (props.value === undefined) {
    inner.value = next
  }
  emit('change', next)
  emit('update:value', next)
}

function pickModel(next: ModelOption): void {
  commit({
    model: next.id,
    effort: carryEffort(model.value, next, value.value.effort),
  })
}

// Outside click and Escape only listen while the panel is open.
let unlisten: (() => void) | undefined
function sync(): void {
  unlisten?.()
  unlisten = undefined
  if (!open.value) {
    return
  }
  const onPointer = (event: PointerEvent): void => {
    if (!rootEl.value?.contains(event.target as Node)) {
      open.value = false
    }
  }
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      // Only pull focus back when it was in the panel; Escape pressed
      // elsewhere on the page just closes it.
      if (rootEl.value?.contains(document.activeElement)) {
        triggerEl.value?.focus()
      }
      open.value = false
    }
  }
  document.addEventListener('pointerdown', onPointer)
  document.addEventListener('keydown', onKey)
  unlisten = () => {
    document.removeEventListener('pointerdown', onPointer)
    document.removeEventListener('keydown', onKey)
  }
}
onMounted(sync)
watch(open, sync, { flush: 'post' })
onBeforeUnmount(() => unlisten?.())

// Up and Down move through the models, like a radio group.
function onOptionKey(event: KeyboardEvent, index: number): void {
  const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number | undefined>)[event.key]
  if (step === undefined) {
    return
  }
  event.preventDefault()
  const next = (index + step + props.models.length) % props.models.length
  optionEls.get(next)?.focus()
  pickModel(props.models[next])
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      ref="root"
      v-bind="$attrs"
      :class="cn('w-full max-w-sm', props.class)"
    >
      <div class="relative flex h-11 items-center rounded-full bg-black/5 px-1.5 dark:bg-white/5">
        <button
          ref="trigger"
          :aria-controls="panelId"
          :aria-expanded="open"
          :aria-label="`Model: ${model.name}, ${effort?.label} effort. Change`"
          :class="cn(
            'flex h-8 items-center gap-2 rounded-full px-2.5 text-xs text-zinc-700 outline-hidden transition-colors duration-150 hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-200 dark:hover:bg-white/10',
            open && 'bg-black/5 dark:bg-white/10',
          )"
          type="button"
          @click="open = !open"
        >
          <span class="flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-3.5">
            <ModelMark :model="model" />
          </span>
          <span class="font-medium">{{ model.name }}</span>
          <span class="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
            <EffortGlyph :count="model.efforts.length" :level="level" />
            {{ effort?.label }}
          </span>
          <ChevronDown
            aria-hidden="true"
            :class="cn(
              'size-3 text-zinc-400 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
              open && 'rotate-180',
            )"
          />
        </button>
        <!-- After the trigger in the DOM, so Tab moves from it into the panel, which still opens above. -->
        <AnimatePresence>
          <motion.div
            v-if="open"
            :id="panelId"
            :animate="{ opacity: 1, scale: 1, y: 0 }"
            class="absolute bottom-full left-0 z-10 mb-2 w-80 max-w-[calc(100vw-2rem)] origin-bottom-left rounded-2xl bg-white p-1 shadow-[0_8px_24px_-8px_rgb(0_0_0/0.18)] ring-1 ring-black/10 dark:bg-zinc-900 dark:ring-white/10"
            :exit="{
              opacity: 0,
              scale: 0.97,
              y: 4,
              transition: { duration: 0.12, ease: EASE_OUT },
            }"
            :initial="{ opacity: 0, scale: 0.97, y: 4 }"
            :transition="{ duration: 0.16, ease: EASE_OUT }"
          >
            <div aria-label="Model" role="radiogroup">
              <!-- A two-line option with a check doesn't fit a native radio input. -->
              <button
                v-for="(option, index) in models"
                :key="option.id"
                :ref="optionRef(index)"
                :aria-checked="option.id === model.id"
                class="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-hidden transition-colors duration-150 hover:bg-zinc-100 focus-visible:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:focus-visible:bg-white/5 dark:hover:bg-white/5"
                role="radio"
                :tabindex="option.id === model.id ? 0 : -1"
                type="button"
                @click="pickModel(option)"
                @keydown="onOptionKey($event, index)"
              >
                <span class="flex size-4 shrink-0 items-center justify-center self-start pt-1 [&>*]:size-3.5">
                  <ModelMark :model="option" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-sm text-zinc-900 dark:text-zinc-100">
                    {{ option.name }}
                  </span>
                  <span v-if="option.description" class="block truncate text-xs text-zinc-600 dark:text-zinc-400">
                    {{ option.description }}
                  </span>
                </span>
                <span class="flex size-4 shrink-0 items-center justify-center">
                  <svg
                    v-if="option.id === model.id"
                    aria-hidden="true"
                    class="size-4 text-zinc-900 dark:text-zinc-100"
                    fill="none"
                    viewBox="0 0 16 16"
                  >
                    <motion.path
                      tabindex="-1"
                      :animate="{ pathLength: 1 }"
                      d="M3.5 8.5 6.5 11.5 12.5 4.5"
                      :initial="{ pathLength: 0 }"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.75"
                      :transition="{ duration: 0.22, ease: EASE_OUT }"
                    />
                  </svg>
                </span>
              </button>
            </div>

            <div class="mx-1.5 my-1 border-zinc-100 border-t dark:border-white/10" />

            <div class="px-1.5 pt-1.5 pb-2">
              <div class="mb-2 flex items-baseline justify-between">
                <p
                  :id="effortLabelId"
                  class="font-medium text-xs text-zinc-900 dark:text-zinc-100"
                >
                  Effort
                </p>
                <p class="text-[11px] text-zinc-500 dark:text-zinc-400 [@media(hover:none)]:hidden">
                  ← → to adjust
                </p>
              </div>
              <EffortTrack
                :label-id="effortLabelId"
                :levels="model.efforts"
                :value="level"
                @change="(index) => commit({ model: model.id, effort: model.efforts[index].id })"
              />
              <!-- Fixed height so the panel doesn't jump as hints change. -->
              <div class="relative mt-2 h-8">
                <AnimatePresence :initial="false" mode="popLayout">
                  <motion.p
                    :key="`${model.id}-${effort?.id}`"
                    :animate="{ opacity: 1, filter: 'blur(0px)' }"
                    class="absolute inset-x-0 top-0 text-xs text-zinc-500 leading-4 dark:text-zinc-400"
                    :exit="{ opacity: 0, filter: 'blur(2px)' }"
                    :initial="{ opacity: 0, filter: 'blur(2px)' }"
                    :transition="{ duration: 0.15, ease: EASE_OUT }"
                  >
                    {{ effort?.hint }}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  </MotionConfig>
</template>
