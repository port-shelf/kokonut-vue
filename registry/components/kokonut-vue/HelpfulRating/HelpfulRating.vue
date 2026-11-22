<!--
  Helpful Rating: a page rating whose face changes with each answer, then asks what went wrong or what helped, with quick reasons and an optional note.
  Ported from Kokonut UI's helpful-rating (https://kokonutui.com/docs/feedback/helpful-rating, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, ref, useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Chip from './Chip.vue'
import { EASE_OUT, HIGH_REASONS, LEVELS, LOW_REASONS, MIDDLE, SLIDE } from './defaults'
import Face from './Face.vue'
import MiniFace from './MiniFace.vue'

export interface HelpfulRatingProps {
  /** The question asked above the faces. */
  question?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<HelpfulRatingProps>(), {
  question: 'Was this page helpful?',
})

const emit = defineEmits<{
  /** Called when Send feedback is pressed, with the rating (1 to 5), the reasons picked and the note. */
  submit: [feedback: { rating: number, reasons: string[], note: string }]
}>()

const TITLE_ANIMATE = { opacity: 1, y: 0, filter: 'blur(0px)' }
const TITLE_EXIT = { opacity: 0, y: -6, filter: 'blur(2px)' }
const TITLE_INITIAL = { opacity: 0, y: 6, filter: 'blur(2px)' }
const TITLE_TRANSITION = { duration: 0.22, ease: EASE_OUT }
const LABEL_ANIMATE = { opacity: 1, y: 0 }
const LABEL_EXIT = { opacity: 0, y: -4 }
const LABEL_INITIAL = { opacity: 0, y: 4 }
const LABEL_TRANSITION = { duration: 0.15, ease: EASE_OUT }
const BODY_ANIMATE = { height: 'auto', opacity: 1 }
const BODY_EXIT = {
  height: 0,
  opacity: 0,
  transition: {
    height: { duration: 0.3, ease: EASE_OUT },
    opacity: { duration: 0.15 },
  },
}
const BODY_INITIAL = { height: 0, opacity: 0 }
const BODY_TRANSITION = { duration: 0.3, ease: EASE_OUT }
const MORE_EXIT = { height: 0, opacity: 0 }
const MORE_TRANSITION = {
  height: { duration: 0.3, ease: EASE_OUT },
  opacity: { duration: 0.2, delay: 0.05 },
}
const PROMPT_TRANSITION = { duration: 0.18, ease: EASE_OUT }
const CHIPS_TRANSITION = { staggerChildren: 0.035 }
const AGAIN_ANIMATE = { opacity: 1 }
const AGAIN_EXIT = { opacity: 0, transition: { duration: 0.1 } }
const AGAIN_INITIAL = { opacity: 0 }
const AGAIN_TRANSITION = { duration: 0.2, delay: 0.3 }

const uid = useId()
const rating = ref<number | null>(null)
const preview = ref<number | null>(null)
const reasons = ref<string[]>([])
const note = ref('')
const sent = ref(false)
const buttons: (HTMLButtonElement | null)[] = []

const shown = computed(() => preview.value ?? rating.value ?? MIDDLE)
// Once sent, the face smiles a thank-you in the color of the answer.
const level = computed(() => sent.value
  ? { ...LEVELS[4]!, color: LEVELS[shown.value]!.color }
  : LEVELS[shown.value]!)
const low = computed(() => rating.value !== null && rating.value < MIDDLE)
const choices = computed(() => low.value ? LOW_REASONS : HIGH_REASONS)
const focusable = computed(() => rating.value ?? MIDDLE)

function pick(index: number): void {
  if (rating.value !== null && (index < MIDDLE) !== (rating.value < MIDDLE))
    reasons.value = []
  rating.value = index
}

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

// Arrow keys move between answers like a radio group.
function onKeyDown(event: KeyboardEvent, i: number): void {
  const step = STEPS[event.key]
  if (step) {
    event.preventDefault()
    const next = (i + step + LEVELS.length) % LEVELS.length
    buttons[next]?.focus()
    pick(next)
  }
}

function toggle(reason: string): void {
  reasons.value = reasons.value.includes(reason)
    ? reasons.value.filter(r => r !== reason)
    : [...reasons.value, reason]
}

function reset(): void {
  rating.value = null
  preview.value = null
  reasons.value = []
  note.value = ''
  sent.value = false
}

function send(): void {
  preview.value = null
  sent.value = true
  emit('submit', { rating: rating.value! + 1, reasons: reasons.value, note: note.value })
}

function onPointerEnter(event: PointerEvent, i: number): void {
  if (event.pointerType === 'mouse')
    preview.value = i
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        'w-full max-w-sm overflow-hidden rounded-[24px] border border-zinc-200 bg-white p-5 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
        props.class,
      )"
    >
      <div class="flex flex-col items-center text-center">
        <Face :level="level" :look="shown - MIDDLE" :sent="sent" />
        <div class="relative mt-3 h-6 w-full">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.p
              :key="sent ? 'sent' : 'ask'"
              :animate="TITLE_ANIMATE"
              class="font-semibold text-[16px] tracking-tight"
              :exit="TITLE_EXIT"
              :initial="TITLE_INITIAL"
              :transition="TITLE_TRANSITION"
            >
              {{ sent ? 'Thanks, that helps' : question }}
            </motion.p>
          </AnimatePresence>
        </div>
        <div class="relative mt-0.5 h-5 w-full text-[13px] text-zinc-500 dark:text-zinc-400">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.p
              :key="sent ? 'sent' : level.label"
              :animate="LABEL_ANIMATE"
              :exit="LABEL_EXIT"
              :initial="LABEL_INITIAL"
              :transition="LABEL_TRANSITION"
            >
              {{ sent ? 'We read every note.' : level.label }}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence :initial="false">
        <motion.div
          v-if="!sent"
          key="rating"
          :animate="BODY_ANIMATE"
          class="overflow-hidden"
          :exit="BODY_EXIT"
          :initial="BODY_INITIAL"
          :transition="BODY_TRANSITION"
        >
          <!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -- the radios inside are the focusable, arrow-key controls; a radiogroup is not itself a tab stop -->
          <div
            :aria-label="question"
            class="mt-4 grid grid-cols-5 gap-1.5"
            role="radiogroup"
            @pointerleave="preview = null"
          >
            <!-- face buttons acting as a radio group, with arrow keys handled here -->
            <button
              v-for="(l, i) in LEVELS"
              :key="l.label"
              :ref="(el) => { buttons[i] = el as HTMLButtonElement | null }"
              :aria-checked="rating === i"
              :aria-label="l.label"
              :class="cn(
                'relative flex h-10 items-center justify-center rounded-xl bg-zinc-100 outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:bg-zinc-900 dark:focus-visible:ring-zinc-400',
                rating === i
                  ? 'text-white'
                  : 'text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800 active:bg-zinc-300 dark:text-zinc-400 dark:active:bg-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-100',
              )"
              role="radio"
              :tabindex="i === focusable ? 0 : -1"
              type="button"
              @blur="preview = null"
              @click="pick(i)"
              @focus="preview = i"
              @keydown="onKeyDown($event, i)"
              @pointerenter="onPointerEnter($event, i)"
            >
              <!-- One pill slides to the answer and takes its color. -->
              <motion.span
                v-if="rating === i"
                aria-hidden="true"
                class="absolute inset-0 rounded-xl"
                :layout-id="`${uid}-picked`"
                :style="{
                  backgroundColor: l.pill,
                  transition: 'background-color 200ms ease-out',
                }"
                :transition="SLIDE"
              />
              <MiniFace :bend="l.mouth" />
            </button>
          </div>

          <AnimatePresence :initial="false">
            <motion.div
              v-if="rating !== null"
              key="more"
              :animate="BODY_ANIMATE"
              class="overflow-hidden"
              :exit="MORE_EXIT"
              :initial="BODY_INITIAL"
              :transition="MORE_TRANSITION"
            >
              <div class="relative h-9">
                <AnimatePresence :initial="false" mode="popLayout">
                  <motion.p
                    :key="low ? 'low' : 'high'"
                    :animate="LABEL_ANIMATE"
                    class="pt-4 text-[13px] text-zinc-500 dark:text-zinc-400"
                    :exit="LABEL_EXIT"
                    :initial="LABEL_INITIAL"
                    :transition="PROMPT_TRANSITION"
                  >
                    {{ low ? 'What went wrong?' : 'What helped most?' }}
                  </motion.p>
                </AnimatePresence>
              </div>
              <motion.div
                :key="low ? 'low' : 'high'"
                animate="shown"
                class="mt-2 flex min-h-[72px] flex-wrap content-start gap-1.5"
                initial="hidden"
                :transition="CHIPS_TRANSITION"
              >
                <Chip
                  v-for="reason in choices"
                  :key="reason"
                  :on="reasons.includes(reason)"
                  :reason="reason"
                  @click="toggle(reason)"
                />
              </motion.div>
              <textarea
                v-model="note"
                aria-label="Anything else?"
                class="mt-1 block h-20 w-full resize-none rounded-xl bg-zinc-100 px-3 py-2 text-[16px] outline-hidden placeholder:text-zinc-600 focus-visible:ring-2 focus-visible:ring-zinc-500 sm:text-[14px] dark:bg-zinc-900 dark:placeholder:text-zinc-400 dark:focus-visible:ring-zinc-400"
                placeholder="Anything else? (optional)"
              />
              <button
                class="mt-3 h-10 w-full rounded-xl bg-zinc-900 font-medium text-[14px] text-white outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:focus-visible:ring-zinc-400 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
                type="button"
                @click="send"
              >
                Send feedback
              </button>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence :initial="false">
        <motion.button
          v-if="sent"
          key="again"
          :animate="AGAIN_ANIMATE"
          class="mx-auto mt-3 block text-[12.5px] text-zinc-500 underline-offset-4 outline-hidden hover:text-zinc-900 hover:underline focus-visible:underline dark:text-zinc-400 dark:hover:text-zinc-100"
          :exit="AGAIN_EXIT"
          :initial="AGAIN_INITIAL"
          :transition="AGAIN_TRANSITION"
          type="button"
          @click="reset"
        >
          Change my answer
        </motion.button>
      </AnimatePresence>
    </div>
  </MotionConfig>
</template>
