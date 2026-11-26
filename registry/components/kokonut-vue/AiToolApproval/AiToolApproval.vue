<!--
  AI Tool Approval: approve or deny an agent's tool calls, with decided calls folded into a trace.
  Ported from Kokonut UI's ai-tool-approval (https://kokonutui.com/docs/ai/ai-tool-approval, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ToolCall } from '.'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import ApprovalCard from './ApprovalCard.vue'
import { DEMO_CALLS, useDemoCalls } from './demo'
import TraceLine from './TraceLine.vue'
import { EASE_OUT } from './utils'

export interface AiToolApprovalProps {
  /**
   * The conversation's tool calls, oldest first. When omitted, a demo run
   * plays with three calls to approve.
   */
  calls?: ToolCall[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiToolApprovalProps>(), {
  calls: undefined,
})

const emit = defineEmits<{
  /**
   * Called when the user allows or denies a call. `always` is true when they
   * chose to stop asking for this tool.
   */
  respond: [id: string, approved: boolean, always: boolean]
}>()

const demo = useDemoCalls(() => props.calls === undefined)
const calls = computed(() => props.calls ?? demo.calls.value)
const root = useTemplateRef<HTMLDivElement>('root')
// Set when the user decides from the keyboard (or with focus inside), so
// the next card takes focus instead of it falling back to the page.
let refocus = false
function keepFocus(): void {
  refocus = Boolean(root.value?.contains(document.activeElement))
}
function respond(id: string, approved: boolean, always: boolean): void {
  keepFocus()
  if (props.calls === undefined) {
    demo.respond(id, approved, always)
  }
  emit('respond', id, approved, always)
}
function replay(): void {
  keepFocus()
  demo.reset()
}

// Calls already decided when the list mounts (an older turn) sit still;
// only ones decided from here on unfold into the trace.
const mountedIds = new Set(
  calls.value.filter(call => call.state !== 'approval-requested').map(call => call.id),
)

const pending = computed(() => calls.value.filter(call => call.state === 'approval-requested'))
const decided = computed(() => calls.value.filter(call => call.state !== 'approval-requested'))
const current = computed(() => pending.value[0])
const demoFinished = computed(() =>
  props.calls === undefined
  && calls.value.length === DEMO_CALLS.length
  && pending.value.length === 0
  && calls.value.every(call => call.state !== 'approval-responded'),
)

watch(() => current.value?.id, (currentId) => {
  if (!(currentId && refocus)) {
    return
  }
  refocus = false
  const focused = document.activeElement
  // Leave focus alone if the user has moved on elsewhere meanwhile.
  if (focused && focused !== document.body && !root.value?.contains(focused)) {
    return
  }
  root.value
    ?.querySelector<HTMLElement>(`[data-call-id="${CSS.escape(currentId)}"]`)
    ?.focus()
}, { flush: 'post' })
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      ref="root"
      v-bind="$attrs"
      :class="cn('w-full max-w-md', props.class)"
    >
      <div class="rounded-2xl bg-black/5 p-1.5 dark:bg-white/5">
        <div v-if="decided.length > 0" class="px-2.5 pt-1 pb-1.5">
          <motion.div
            v-for="call in decided"
            :key="call.id"
            :animate="{ opacity: 1, height: 'auto' }"
            :initial="mountedIds.has(call.id) ? false : { opacity: 0, height: 0 }"
            :transition="{ duration: 0.24, ease: EASE_OUT }"
          >
            <TraceLine :call="call" />
          </motion.div>
        </div>
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.div
            v-if="current"
            :key="current.id"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            :exit="{ opacity: 0, y: -6, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, y: 8, filter: 'blur(2px)' }"
            :transition="{ duration: 0.22, ease: EASE_OUT }"
          >
            <p
              v-if="pending.length > 1"
              class="px-2.5 pb-1.5 text-xs text-zinc-600 tabular-nums dark:text-zinc-400"
            >
              {{ `1 of ${pending.length} waiting` }}
            </p>
            <ApprovalCard
              :call="current"
              @respond="(approved, always) => respond(current!.id, approved, always)"
            />
          </motion.div>
        </AnimatePresence>
        <div v-if="demoFinished" class="flex justify-end px-2.5 pb-1">
          <button
            class="rounded-full px-2.5 py-1 text-xs text-zinc-600 outline-hidden transition-colors duration-150 hover:bg-black/5 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-400 dark:focus-visible:ring-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            type="button"
            @click="replay"
          >
            Replay
          </button>
        </div>
      </div>
    </div>
  </MotionConfig>
</template>
