<!--
  AI Attachment: a file dropped into the chat uploads, then the assistant reads it page by page; page citations light the page they point at.
  Ported from Kokonut UI's ai-attachment (https://kokonutui.com/docs/ai/ai-attachment, MIT).
-->
<script setup lang="ts">
import type { FunctionalComponent, HTMLAttributes } from 'vue'
import type { AnswerPart, AttachedFile, AttachmentStatus } from '.'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion-v'
import { computed, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Cite from './Cite.vue'
import { DEMO_ANSWER, DEMO_FILE, DEMO_PROMPT } from './demo'
import FileChip from './FileChip.vue'
import Page from './Page.vue'
import Spinner from './Spinner.vue'
import { usePlayback, useUploadValue } from './usePlayback'
import { bandCount, bandLabel, EASE_OUT, pageState } from './utils'

export interface AiAttachmentProps {
  /** The file being uploaded and read. A demo file when omitted. */
  file?: AttachedFile
  /** The user's message under the file. Only the demo draws one by default. */
  prompt?: string
  /** The answer, with page citations. Shown once the file is read; it can stream. */
  answer?: AnswerPart[]
  /**
   * Pass it to drive the card from your upload and parser; leave it out and
   * the demo plays on `uploadMs` and `pageMs`.
   */
  status?: AttachmentStatus
  /** Share of the file uploaded, 0 to 1, while `uploading`. */
  uploaded?: number
  /** Pages read so far, while `reading`. */
  pagesRead?: number
  /** Seconds the reading took, shown once it's done. */
  duration?: number
  /** Why it failed, when `status` is `error`. */
  error?: string
  /** Demo only: how long the upload takes, in ms. */
  uploadMs?: number
  /** Demo only: how long each page takes to read, in ms. */
  pageMs?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiAttachmentProps>(), {
  file: () => DEMO_FILE,
  prompt: undefined,
  answer: undefined,
  status: undefined,
  uploaded: undefined,
  pagesRead: undefined,
  duration: undefined,
  error: undefined,
  uploadMs: 1400,
  pageMs: 260,
})
// Renders a run of the answer as a bare text node: a template line break
// around `{{ part }}` would add spaces around the citations.
const Text: FunctionalComponent<{ text: string }> = props => props.text
Text.props = ['text']

const driven = computed(() => props.status !== undefined)
const isDemo = computed(() => !driven.value && props.answer === undefined)
const reduce = useReducedMotion()
const playback = usePlayback(
  () => props.file.pages,
  () => props.uploadMs,
  () => props.pageMs,
  () => !driven.value,
)
const drivenUpload = useUploadValue(() => props.uploaded)
const phase = computed(() => props.status ?? playback.phase.value)
const uploaded = computed(() => driven.value ? drivenUpload : playback.uploaded)
const read = computed(() => driven.value ? (props.pagesRead ?? 0) : playback.read.value)
const shownPrompt = computed(() => props.prompt ?? (isDemo.value ? DEMO_PROMPT : undefined))
const shownAnswer = computed(() => props.answer ?? (isDemo.value ? DEMO_ANSWER : []))
const lit = ref<number | null>(null)

const done = computed(() => phase.value === 'done')
const failed = computed(() => phase.value === 'error')
const secondsTaken = computed(() => driven.value ? props.duration : playback.seconds())
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="phase"
    >
      <div class="flex flex-col items-end gap-1.5">
        <FileChip :file="file" :phase="phase" :progress="uploaded" />
        <p
          v-if="shownPrompt"
          class="max-w-[85%] text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100"
        >
          {{ shownPrompt }}
        </p>
      </div>

      <AnimatePresence>
        <motion.div
          v-if="phase !== 'uploading'"
          :animate="{ opacity: 1, y: 0 }"
          class="rounded-[22px] bg-black/[0.04] p-1 dark:bg-white/[0.06]"
          :initial="{ opacity: 0, y: 6 }"
          :transition="{ duration: 0.35, ease: EASE_OUT }"
        >
          <div class="flex h-8 items-center gap-2 overflow-hidden px-3 text-[12px]">
            <span class="relative flex size-3.5 items-center justify-center">
              <AnimatePresence :initial="false" mode="popLayout">
                <motion.span
                  v-if="failed"
                  key="failed"
                  :animate="{ opacity: 1 }"
                  class="size-2 rounded-full bg-rose-500"
                  :initial="{ opacity: 0 }"
                />
                <motion.svg
                  v-if="done"
                  key="done"
                  tabindex="-1"
                  :animate="{ opacity: 1 }"
                  aria-hidden="true"
                  class="size-3.5 text-emerald-600 dark:text-emerald-400"
                  fill="none"
                  :initial="{ opacity: 0 }"
                  viewBox="0 0 16 16"
                >
                  <motion.path
                    tabindex="-1"
                    :animate="{ pathLength: 1 }"
                    d="M3.5 8.5l3 3 6-7"
                    :initial="{ pathLength: 0 }"
                    stroke="currentColor"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    :transition="{ duration: 0.35, ease: EASE_OUT }"
                  />
                </motion.svg>
                <motion.span
                  v-if="!(done || failed)"
                  key="spin"
                  :exit="{ opacity: 0 }"
                >
                  <Spinner />
                </motion.span>
              </AnimatePresence>
            </span>
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.span
                :key="phase"
                :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
                :class="cn(
                  'min-w-0 truncate font-medium',
                  failed
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-zinc-700 dark:text-zinc-300',
                )"
                :exit="{ opacity: 0, y: -6, filter: 'blur(2px)' }"
                :initial="{ opacity: 0, y: 6, filter: 'blur(2px)' }"
                :transition="{ duration: 0.22, ease: EASE_OUT }"
              >
                {{ bandLabel(phase, file, error) }}
              </motion.span>
            </AnimatePresence>
            <span class="ml-auto shrink-0 font-mono text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400">
              {{ bandCount(phase, read, file.pages, secondsTaken) }}
            </span>
          </div>

          <div class="grid grid-cols-12 gap-1 rounded-[18px] bg-white p-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.06] sm:gap-1.5 dark:bg-zinc-900 dark:ring-white/[0.08]">
            <Page
              v-for="(_, i) in file.pages"
              :key="i"
              :index="i"
              :lit="lit === i + 1"
              :page-ms="pageMs"
              :reduce="Boolean(reduce)"
              :state="pageState(i, read, phase)"
            />
          </div>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        <motion.p
          v-if="done && shownAnswer.length > 0"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.4, ease: EASE_OUT, delay: 0.15 }"
        >
          <template v-for="(part, i) in shownAnswer" :key="i">
            <Text v-if="typeof part === 'string'" :text="part" />
            <Cite
              v-else
              :active="lit === part.page"
              :page="part.page"
              @light="lit = $event"
            />
          </template>
        </motion.p>
      </AnimatePresence>
      <p aria-live="polite" class="sr-only">
        {{ phase === 'uploading' ? '' : bandLabel(phase, file, error) }}
      </p>
    </div>
  </MotionConfig>
</template>
