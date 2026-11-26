<!--
  AI Connect: a tool call that stops because an app is not connected. Connect it right in the message, and the call picks up where it stopped.
  Ported from Kokonut UI's ai-connect (https://kokonutui.com/docs/ai/ai-connect, MIT).
-->
<script setup lang="ts">
import type { FunctionalComponent, HTMLAttributes } from 'vue'
import type { ConnectScope, ConnectStatus } from '.'
import type { Step } from './utils'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, h, onBeforeUnmount, onMounted, ref, useSlots, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AccessCard from './AccessCard.vue'
import AutoHeight from './AutoHeight.vue'
import CallBand from './CallBand.vue'
import { DEMO_SCOPES } from './defaults'
import GitHubMark from './GitHubMark.vue'
import { AUTO, demoConnect, drivenStep, EASE_OUT, reasonOf, shownText } from './utils'

export interface AiConnectProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** Your product's name, as the person knows it. */
  agent?: string
  /** The app the tool needs, e.g. "GitHub". */
  app?: string
  /** Background of the app's tile and button, its brand colour. */
  appColor?: string
  /** Why it's needed, e.g. "to open a pull request on acme/web". */
  reason?: string
  scopes?: ConnectScope[]
  /** The tool call, while running and once done. */
  running?: string
  done?: string
  /** What the call works on, e.g. a repo. */
  target?: string
  /** Shown on the right of the call once done, e.g. "#142". */
  result?: string
  /** What the assistant says once the call is done. The `answer` slot takes richer content. */
  answer?: string
  /**
   * Pass it to drive the card from your tool call. Leave it out and the demo
   * plays through by itself.
   */
  status?: ConnectStatus
  /** Why the call failed, shown when `status` is `error`. */
  error?: string
  /**
   * Runs your OAuth flow. Resolve once connected, then retry the call and
   * move `status` on. Throw and the card stays, with the error's message.
   */
  onConnect?: () => Promise<void>
  /** "Not now". Live, it only shows when you pass this. */
  onSkip?: () => void
  /** What the assistant says after "Not now". The `skipped` slot takes richer content. */
  skipped?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiConnectProps>(), {
  prompt: undefined,
  agent: 'Kokonut',
  app: 'GitHub',
  appColor: '#1f2328',
  reason: 'to open a pull request on kokonut/web',
  scopes: () => DEMO_SCOPES,
  running: 'Opening a pull request',
  done: 'Opened a pull request',
  target: undefined,
  result: undefined,
  answer: undefined,
  status: undefined,
  error: undefined,
  onConnect: undefined,
  onSkip: undefined,
  skipped: undefined,
})

defineSlots<{
  /** Your product's mark, about 18px. Replaces the first letter of `agent`. */
  agentLogo?: () => unknown
  /** The app's mark, about 18px. Defaults to the GitHub mark. */
  appLogo?: () => unknown
  /** What the assistant says once the call is done. */
  answer?: () => unknown
  /** What the assistant says after "Not now". */
  skipped?: () => unknown
}>()

const slots = useSlots()
const AppLogo: FunctionalComponent = () => slots.appLogo
  ? slots.appLogo()
  : h(GitHubMark, { class: 'size-[18px]' })
const AgentLogo: FunctionalComponent = () => slots.agentLogo?.()

const driven = computed(() => props.status !== undefined)
const shown = computed(() => shownText(
  { prompt: props.prompt, target: props.target, result: props.result, answer: props.answer, skipped: props.skipped },
  !driven.value,
))
const own = ref<Step>(driven.value ? 'blocked' : 'running')
const connectError = ref<string>()
const step = computed<Step>(() =>
  props.status !== undefined ? drivenStep(props.status, own.value) : own.value,
)

// Steps that move on by themselves.
let timer: ReturnType<typeof setTimeout> | undefined
function schedule(): void {
  clearTimeout(timer)
  const auto = AUTO[own.value]
  if (!auto || driven.value) {
    return
  }
  timer = setTimeout(() => {
    own.value = auto[1]
  }, auto[0])
}
onMounted(schedule)
watch([own, driven], schedule, { flush: 'post' })
onBeforeUnmount(() => clearTimeout(timer))

async function connect(): Promise<void> {
  own.value = 'authorizing'
  connectError.value = undefined
  try {
    await (props.onConnect ?? demoConnect)()
    own.value = 'connected'
  }
  catch (e) {
    connectError.value = reasonOf(e)
    own.value = 'blocked'
  }
}

function skip(): void {
  own.value = 'skipped'
  props.onSkip?.()
}

const asking = computed(() =>
  step.value === 'blocked' || step.value === 'authorizing' || step.value === 'connected',
)
const closing = computed<'answer' | 'skipped' | undefined>(() => {
  if (step.value === 'done') {
    return 'answer'
  }
  return step.value === 'skipped' ? 'skipped' : undefined
})
const hasClosing = computed(() =>
  closing.value !== undefined && Boolean(slots[closing.value] || shown.value[closing.value]),
)
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="step"
    >
      <p
        v-if="shown.prompt"
        class="max-w-[85%] self-end text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100"
      >
        {{ shown.prompt }}
      </p>

      <AutoHeight class="rounded-[22px] bg-black/[0.04] dark:bg-white/[0.06]">
        <CallBand
          :app="app"
          :done="done"
          :error="error"
          :logo="AppLogo"
          :result="shown.result"
          :running="running"
          :step="step"
          :target="shown.target"
        />
        <AnimatePresence :initial="false">
          <motion.div
            v-if="asking"
            key="card"
            :animate="{ opacity: 1, filter: 'blur(0px)' }"
            :exit="{ opacity: 0, filter: 'blur(4px)' }"
            :initial="{ opacity: 0, filter: 'blur(4px)' }"
            :transition="{ duration: 0.25, ease: EASE_OUT }"
          >
            <AccessCard
              :agent="agent"
              :agent-logo="$slots.agentLogo ? AgentLogo : undefined"
              :app="app"
              :app-color="appColor"
              :can-skip="!driven || Boolean(onSkip)"
              :error="connectError"
              :logo="AppLogo"
              :reason="reason"
              :scopes="scopes"
              :step="step"
              @connect="connect"
              @skip="skip"
            />
          </motion.div>
        </AnimatePresence>
      </AutoHeight>

      <AnimatePresence>
        <motion.div
          v-if="closing && hasClosing"
          key="closing"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.4, ease: EASE_OUT, delay: 0.15 }"
        >
          <slot v-if="$slots[closing]" :name="closing" />
          <template v-else>
            {{ shown[closing] }}
          </template>
        </motion.div>
      </AnimatePresence>
    </div>
  </MotionConfig>
</template>
