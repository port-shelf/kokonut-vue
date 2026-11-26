<!--
  AI Schedule: meeting times the assistant found, each with a strip of both calendars so you can see why it is free. Booking folds the list into the event.
  Ported from Kokonut UI's ai-schedule (https://kokonutui.com/docs/ai/ai-schedule, MIT).
-->
<script setup lang="ts">
import type { FunctionalComponent, HTMLAttributes, VNode } from 'vue'
import type { SchedulePerson, ScheduleSlot } from '.'
import type { Status } from './utils'
import { Globe } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, ref, useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Avatar from './Avatar.vue'
import BookButton from './BookButton.vue'
import { DEMO_SLOTS, DEMO_TEXT } from './defaults'
import DrawnCheck from './DrawnCheck.vue'
import KeyDot from './KeyDot.vue'
import SlotRow from './SlotRow.vue'
import { EASE_OUT, reasonOf } from './utils'

export interface AiScheduleProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** What the assistant says above the times. */
  message?: string
  /** What it says once booked, from the slot that was booked. */
  confirmation?: (slot: ScheduleSlot) => VNode | string
  /** The event's name, on each slot. */
  title?: string
  /** How long the meeting is, as shown above the times. */
  duration?: string
  /** The time zone the times are shown in. */
  timezone?: string
  /** The person you are meeting. */
  with?: SchedulePerson
  /** You, shown on the invite once it is booked. */
  me?: SchedulePerson
  /** The free times, usually a tool's output. Leave it out for the demo. */
  slots?: ScheduleSlot[]
  /**
   * Books the slot. Resolve once the invite is out. Throw and the times come
   * back with the error's message, e.g. when the slot was just taken.
   */
  onBook?: (slot: ScheduleSlot) => Promise<void>
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiScheduleProps>(), {
  prompt: undefined,
  message: undefined,
  confirmation: undefined,
  title: 'Roadmap sync',
  duration: '30 min',
  timezone: 'CET',
  with: () => ({ name: 'Priya Shah', initials: 'PS' }),
  me: () => ({ name: 'You', initials: 'M' }),
  slots: undefined,
  onBook: () => new Promise<void>(r => setTimeout(r, 900)),
})

const isDemo = computed(() => props.slots === undefined)
// The chat text around the card: the demo's only when it's the demo.
const shownPrompt = computed(() => isDemo.value ? (props.prompt ?? DEMO_TEXT.prompt) : props.prompt)
const shownMessage = computed(() => isDemo.value ? (props.message ?? DEMO_TEXT.message) : props.message)
const shownConfirmation = computed(() => isDemo.value ? (props.confirmation ?? DEMO_TEXT.confirmation) : props.confirmation)

const allSlots = computed(() => props.slots ?? DEMO_SLOTS)
const name = useId()
const error = ref<string>()
const selected = ref(allSlots.value[0]?.id)
const status = ref<Status>('pick')
const slot = computed(() => allSlots.value.find(s => s.id === selected.value) ?? allSlots.value[0])
const first = computed(() => props.with.name.split(' ')[0])
const visible = computed(() => status.value === 'booked' ? [slot.value] : allSlots.value)

async function book(): Promise<void> {
  status.value = 'booking'
  error.value = undefined
  try {
    await props.onBook(slot.value)
    status.value = 'booked'
  }
  catch (e) {
    error.value = reasonOf(e)
    status.value = 'pick'
  }
}

function select(id: string): void {
  selected.value = id
  error.value = undefined
}

// Renders what `confirmation` returns, which may be plain text or a vnode.
const Confirmation: FunctionalComponent<{ entry: ScheduleSlot }> = p => shownConfirmation.value?.(p.entry) ?? null
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="error ? 'error' : status"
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

      <div class="rounded-[22px] bg-black/[0.04] p-1 dark:bg-white/[0.06]">
        <div class="flex h-8 items-center justify-between px-3 text-[12px] text-zinc-600 dark:text-zinc-400">
          <span class="truncate">
            <span class="font-medium text-zinc-700 dark:text-zinc-300">{{ duration }}</span>{{ ` with ${props.with.name}` }}
          </span>
          <span class="flex shrink-0 items-center gap-1">
            <Globe aria-hidden="true" class="size-3" />
            {{ `Your time · ${timezone}` }}
          </span>
        </div>

        <fieldset
          class="min-w-0 rounded-[18px] bg-white p-1 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/[0.08]"
          :disabled="status !== 'pick'"
        >
          <legend class="sr-only">
            Pick a time
          </legend>
          <AnimatePresence :initial="false">
            <motion.div
              v-for="s in visible"
              :key="s.id"
              :animate="{ height: 'auto', opacity: 1 }"
              class="overflow-hidden"
              :exit="{ height: 0, opacity: 0 }"
              :initial="{ height: 0, opacity: 0 }"
              :transition="{ duration: 0.35, ease: EASE_OUT }"
            >
              <SlotRow
                :booked="status === 'booked'"
                :checked="s.id === selected"
                :entry="s"
                :guest="first"
                :name="name"
                :title="title"
                @select="select(s.id)"
              />
            </motion.div>
          </AnimatePresence>
        </fieldset>

        <div class="flex h-12 items-center gap-3 pr-1.5 pl-3">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              v-if="status === 'booked'"
              key="sent"
              :animate="{ opacity: 1, filter: 'blur(0px)' }"
              class="flex min-w-0 flex-1 items-center gap-2.5 text-[12.5px] text-zinc-600 dark:text-zinc-300"
              :initial="{ opacity: 0, filter: 'blur(3px)' }"
              :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.2 }"
            >
              <span class="flex gap-0.5">
                <Avatar :person="me" tone="you" />
                <Avatar :person="props.with" tone="them" />
              </span>
              <span class="truncate">{{ `Invite sent to ${first}` }}</span>
              <DrawnCheck />
            </motion.span>
            <motion.span
              v-else-if="error"
              key="error"
              :animate="{ opacity: 1 }"
              class="min-w-0 flex-1 truncate text-[12px] text-rose-700 dark:text-rose-400"
              :exit="{ opacity: 0 }"
              :initial="{ opacity: 0 }"
              role="alert"
              :title="error"
              :transition="{ duration: 0.2 }"
            >
              {{ error }}
            </motion.span>
            <motion.span
              v-else
              key="legend"
              class="flex min-w-0 flex-1 items-center gap-3 text-[11.5px] text-zinc-600 dark:text-zinc-400"
              :exit="{ opacity: 0, filter: 'blur(3px)' }"
              :transition="{ duration: 0.2 }"
            >
              <KeyDot label="Busy" swatch="bg-zinc-300 dark:bg-zinc-600" />
              <KeyDot label="Free for both" swatch="bg-blue-500" />
            </motion.span>
          </AnimatePresence>
          <BookButton
            v-if="status !== 'booked'"
            :busy="status === 'booking'"
            :label="`Book ${slot.weekday}`"
            @click="book"
          />
        </div>
      </div>

      <AnimatePresence>
        <motion.p
          v-if="status === 'booked' && shownConfirmation"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.4, ease: EASE_OUT, delay: 0.45 }"
        >
          <Confirmation :entry="slot" />
        </motion.p>
      </AnimatePresence>
      <p aria-live="polite" class="sr-only">
        {{ status === 'booking' ? 'Booking' : '' }}{{ status === 'booked' ? `Booked, invite sent to ${first}` : '' }}
      </p>
    </div>
  </MotionConfig>
</template>
