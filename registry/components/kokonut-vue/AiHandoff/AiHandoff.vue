<!--
  AI Handoff: the assistant hands the chat to a person, with what they will see so you don't repeat yourself. The queue counts down and the agent joins the thread.
  Ported from Kokonut UI's ai-handoff (https://kokonutui.com/docs/ai/ai-handoff, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { HandoffAgent, HandoffStatus } from '.'
import { Headset } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AutoHeight from './AutoHeight.vue'
import { DEMO_AGENTS, DEMO_SHARED } from './defaults'
import DrawnCheck from './DrawnCheck.vue'
import { useQueue } from './useQueue'
import { EASE_IN_OUT, EASE_OUT, FLIGHT_S, place, shownText, TYPING_MS } from './utils'

export interface AiHandoffProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** What the assistant says before handing over. */
  message?: string
  team?: string
  /** What the person taking over gets, so nobody asks twice. */
  shared?: string[]
  /** The team. The first one is who picks it up, so put them first. */
  agents?: HandoffAgent[]
  /** Place in line. Live, pass each new place; the demo counts down from it. */
  position?: number
  /**
   * Pass it to drive the card from your queue: `waiting` shows `position`,
   * `joined` brings the first agent in. Leave it out and the demo plays on
   * `stepMs`.
   */
  status?: HandoffStatus
  /**
   * The agent's first message. Live, they show as typing until you pass it;
   * the demo types for a moment, then shows it.
   */
  reply?: string
  /** One line under the team while waiting. */
  waitHint?: string
  /** Demo only: ms per place in line. */
  stepMs?: number
  /** Shows "Keep chatting with AI" while waiting. */
  onStay?: () => void
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiHandoffProps>(), {
  prompt: undefined,
  message: undefined,
  team: 'Billing',
  shared: () => DEMO_SHARED,
  agents: () => DEMO_AGENTS,
  position: 3,
  status: undefined,
  reply: undefined,
  waitHint: 'Usually replies in about 2 min',
  stepMs: 1300,
  onStay: undefined,
})

const id = useId()
const driven = computed(() => props.status !== undefined)
const shown = computed(() => shownText(
  { prompt: props.prompt, message: props.message, reply: props.reply },
  !driven.value,
))
const { status, line } = useQueue(() => props.status, () => props.position, () => props.stepMs)
const typingDemo = ref(true)
// Live, the agent types until you pass their first message.
const typing = computed(() => (driven.value ? shown.value.reply === undefined : typingDemo.value))
const landed = ref(false)
const agent = computed(() => props.agents[0])
const picking = computed(() => status.value === 'picking')
const open = computed(() => status.value === 'waiting' || picking.value)

// They type for a moment before the first message lands.
let landTimer: ReturnType<typeof setTimeout> | undefined
let typingTimer: ReturnType<typeof setTimeout> | undefined
watch(status, (value, _old, onCleanup) => {
  if (value !== 'joined') {
    return
  }
  landTimer = setTimeout(() => {
    landed.value = true
  }, FLIGHT_S * 1000 + 50)
  typingTimer = setTimeout(() => {
    typingDemo.value = false
  }, TYPING_MS)
  onCleanup(() => {
    clearTimeout(landTimer)
    clearTimeout(typingTimer)
  })
}, { flush: 'post', immediate: true })
onBeforeUnmount(() => {
  clearTimeout(landTimer)
  clearTimeout(typingTimer)
})

function stay(): void {
  status.value = 'stayed'
  props.onStay?.()
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="status"
    >
      <p
        v-if="shown.prompt"
        class="max-w-[85%] self-end text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100"
      >
        {{ shown.prompt }}
      </p>
      <p
        v-if="shown.message"
        class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
      >
        {{ shown.message }}
      </p>

      <AutoHeight class="rounded-[22px] bg-black/[0.04] dark:bg-white/[0.06]">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.div
            v-if="open"
            key="card"
            :exit="{ opacity: 0, filter: 'blur(4px)' }"
            :transition="{ duration: 0.2 }"
          >
            <div class="flex h-8 items-center gap-2 px-3 text-[12px] text-zinc-600 dark:text-zinc-400">
              <Headset aria-hidden="true" class="size-3.5" />
              <span class="min-w-0 truncate">
                {{ 'Handing over to ' }}<span class="font-medium text-zinc-700 dark:text-zinc-300">{{ team }}</span>
              </span>
              <span class="relative ml-auto h-4 shrink-0 overflow-hidden tabular-nums">
                <AnimatePresence :initial="false" mode="popLayout">
                  <motion.span
                    :key="picking ? 'picked' : line"
                    :animate="{ y: 0, opacity: 1 }"
                    class="block leading-4"
                    :exit="{ y: -10, opacity: 0 }"
                    :initial="{ y: 10, opacity: 0 }"
                    :transition="{ duration: 0.25, ease: EASE_OUT }"
                  >
                    {{ picking ? `${agent.name} is joining` : place(line) }}
                  </motion.span>
                </AnimatePresence>
              </span>
            </div>

            <div class="rounded-[18px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/[0.08]">
              <p class="px-3.5 pt-3 font-medium text-[11.5px] text-zinc-500 dark:text-zinc-400">
                They’ll see this, so you won’t repeat yourself
              </p>
              <ul class="space-y-1.5 px-3.5 pt-2 pb-3 text-[13px]">
                <li
                  v-for="(item, i) in shared"
                  :key="item"
                  class="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-300"
                >
                  <DrawnCheck :delay="0.25 + i * 0.22" />
                  <span class="min-w-0 truncate">{{ item }}</span>
                </li>
              </ul>
              <div class="flex items-center gap-2.5 border-black/[0.06] border-t px-3.5 py-2.5 dark:border-white/[0.08]">
                <span class="flex">
                  <motion.span
                    v-for="(a, i) in agents"
                    :key="a.name"
                    :animate="{ opacity: picking && i > 0 ? 0.25 : 1 }"
                    :class="cn(
                      '-ml-1 flex size-6 items-center justify-center rounded-full font-semibold text-[10px] ring-2 transition-[box-shadow] duration-200 first:ml-0',
                      picking && i === 0
                        ? 'ring-zinc-900 dark:ring-zinc-100'
                        : 'ring-white dark:ring-zinc-900',
                      a.tone,
                    )"
                    :initial="false"
                    :layout-id="i === 0 ? `${id}-agent` : undefined"
                    :style="{ zIndex: agents.length - i }"
                    :title="a.name"
                    :transition="{ duration: 0.3, ease: EASE_OUT }"
                  >
                    {{ a.initials }}
                  </motion.span>
                </span>
                <span class="min-w-0 flex-1 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                  {{ picking ? `${agent.name} picked it up` : waitHint }}
                </span>
              </div>
            </div>

            <div :class="cn('flex justify-end px-1 pt-1', driven && !onStay && 'hidden')">
              <button
                class="h-8 rounded-full px-3 font-medium text-[12.5px] text-zinc-600 outline-hidden transition-colors duration-150 hover:bg-black/[0.04] hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-blue-600 active:bg-black/[0.07] disabled:opacity-50 dark:text-zinc-400 dark:active:bg-white/[0.1] dark:hover:bg-white/[0.06] dark:hover:text-zinc-100 dark:focus-visible:ring-blue-400"
                :disabled="picking"
                type="button"
                @click="stay"
              >
                Keep chatting with AI
              </button>
            </div>
          </motion.div>
          <motion.div
            v-else
            key="folded"
            :animate="{ opacity: 1, filter: 'blur(0px)' }"
            class="flex h-9 items-center gap-2 px-3 text-[12.5px] text-zinc-600 dark:text-zinc-400"
            :initial="{ opacity: 0, filter: 'blur(3px)' }"
            :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.1 }"
          >
            <Headset aria-hidden="true" class="size-3.5" />
            <span class="min-w-0 truncate">
              {{
                status === 'joined'
                  ? `Handed over to ${team} with ${shared.length} details`
                  : 'Handoff cancelled'
              }}
            </span>
          </motion.div>
        </AnimatePresence>
      </AutoHeight>

      <AnimatePresence :initial="false" mode="popLayout">
        <motion.div
          v-if="status === 'joined'"
          key="joined"
          :animate="{ opacity: 1 }"
          class="flex flex-col gap-3"
          :initial="{ opacity: 0 }"
          :transition="{ duration: 0.2 }"
        >
          <div class="flex items-center gap-3 text-[12px] text-zinc-500 dark:text-zinc-400">
            <span class="h-px flex-1 bg-black/[0.08] dark:bg-white/10" />
            <span class="flex items-center gap-2">
              <!-- Shared only for the flight in; once landed it stays put
                   while the messages below it change height. -->
              <motion.span
                :class="cn(
                  'flex size-5 items-center justify-center rounded-full font-semibold text-[9px]',
                  agent.tone,
                )"
                :layout-id="landed ? undefined : `${id}-agent`"
                :transition="{ duration: FLIGHT_S, ease: EASE_IN_OUT }"
              >
                {{ agent.initials }}
              </motion.span>
              <span>
                <span class="font-medium text-zinc-700 dark:text-zinc-300">{{ agent.name }}</span>{{ ` from ${team} joined` }}
              </span>
            </span>
            <span class="h-px flex-1 bg-black/[0.08] dark:bg-white/10" />
          </div>

          <motion.div
            :animate="{ opacity: 1, y: 0 }"
            class="flex items-end gap-2"
            :initial="{ opacity: 0, y: 6 }"
            :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.35 }"
          >
            <span
              :class="cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full font-semibold text-[11px]',
                agent.tone,
              )"
            >
              {{ agent.initials }}
            </span>
            <!-- Typing dots and the reply are two bubbles that crossfade,
                 so the bubble never stretches its text mid-way. -->
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.span
                v-if="typing"
                key="typing"
                class="flex h-9 items-center gap-1 rounded-2xl rounded-bl-md bg-white px-3.5 ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10"
                :exit="{ opacity: 0, filter: 'blur(2px)' }"
                :transition="{ duration: 0.15 }"
              >
                <span class="sr-only">{{ `${agent.name} is typing` }}</span>
                <motion.span
                  v-for="d in [0, 1, 2]"
                  :key="d"
                  :animate="{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }"
                  class="size-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500"
                  :transition="{
                    duration: 0.9,
                    delay: d * 0.15,
                    repeat: Number.POSITIVE_INFINITY,
                  }"
                />
              </motion.span>
              <motion.p
                v-else
                key="reply"
                :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
                class="min-w-0 max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-[14px] text-zinc-800 leading-6 ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:text-zinc-200 dark:ring-white/10"
                :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
                :transition="{ duration: 0.3, ease: EASE_OUT }"
              >
                {{ shown.reply }}
              </motion.p>
            </AnimatePresence>
          </motion.div>
        </motion.div>

        <motion.p
          v-else-if="status === 'stayed'"
          key="stayed"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.35, ease: EASE_OUT }"
        >
          Okay, I’ll stay with you. I can’t refund it myself, but I can draft the request so it’s ready whenever you want to send it.
        </motion.p>
      </AnimatePresence>
      <p aria-live="polite" class="sr-only">
        {{ status === 'waiting' ? place(line) : '' }}{{ status === 'joined' ? `${agent.name} from ${team} joined` : '' }}
      </p>
    </div>
  </MotionConfig>
</template>
