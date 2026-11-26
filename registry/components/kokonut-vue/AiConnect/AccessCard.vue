<!--
  AccessCard: the card that asks for access: two tiles, the reason, the scopes and the connect button.
-->
<script setup lang="ts">
import type { Component } from 'vue'
import type { ConnectScope } from '.'
import type { Link, Step } from './utils'
import { Check } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Handshake from './Handshake.vue'
import Spinner from './Spinner.vue'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** Your product's name. */
  agent: string
  /** Replaces the first letter of the product's name in its tile. */
  agentLogo?: Component
  /** The app's name. */
  app: string
  /** Background of the app's tile and button. */
  appColor: string
  /** The app's mark. */
  logo: Component
  /** Why access is needed. */
  reason: string
  /** What it asks for. */
  scopes: ConnectScope[]
  /** Where the card is. */
  step: Step
  /** Why the last attempt failed. */
  error?: string
  /** Whether "Not now" shows. */
  canSkip: boolean
}>()

const emit = defineEmits<{
  /** The person pressed the connect button. */
  connect: []
  /** The person pressed "Not now". */
  skip: []
}>()

const waiting = computed(() => props.step === 'authorizing')
const linked = computed(() => props.step === 'connected')
const link = computed<Link>(() => {
  if (linked.value) {
    return 'linked'
  }
  return waiting.value ? 'waiting' : 'idle'
})
</script>

<template>
  <div class="m-1 mt-0 rounded-[18px] bg-white px-4 pt-5 pb-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/[0.08]">
    <div class="flex items-center justify-center">
      <span class="flex size-10 items-center justify-center rounded-xl bg-zinc-100 font-semibold text-[15px] text-zinc-900 ring-1 ring-black/[0.06] dark:bg-zinc-800 dark:text-zinc-100 dark:ring-white/10">
        <component :is="agentLogo" v-if="agentLogo" />
        <template v-else>{{ agent.slice(0, 1) }}</template>
      </span>
      <Handshake :state="link" />
      <span
        class="flex size-10 items-center justify-center rounded-xl text-white dark:ring-1 dark:ring-white/15"
        :style="{ backgroundColor: appColor }"
      >
        <component :is="logo" />
      </span>
    </div>

    <div class="mt-4 text-center">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.p
          :key="linked ? 'linked' : 'ask'"
          :animate="{ opacity: 1, y: 0 }"
          class="font-medium text-[15px] text-zinc-900 dark:text-zinc-100"
          :exit="{ opacity: 0, y: -4 }"
          :initial="{ opacity: 0, y: 4 }"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
        >
          {{ linked ? `${app} connected` : `Connect ${app} to continue` }}
        </motion.p>
      </AnimatePresence>
      <p class="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
        {{
          linked
            ? "Picking up where it stopped…"
            : `${agent} needs access ${reason}.`
        }}
      </p>
    </div>

    <ul class="mt-4 space-y-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-[12.5px] ring-1 ring-black/[0.04] dark:bg-white/[0.03] dark:ring-white/[0.06]">
      <li
        v-for="scope in scopes"
        :key="scope.label"
        :class="cn(
          'flex items-center gap-2',
          scope.denied
            ? 'text-zinc-500 dark:text-zinc-400'
            : 'text-zinc-700 dark:text-zinc-300',
        )"
      >
        <span class="flex size-4 shrink-0 items-center justify-center text-zinc-400 dark:text-zinc-500">
          <component :is="scope.icon" v-if="scope.icon" aria-hidden="true" class="size-3.5" />
          <Check v-else aria-hidden="true" class="size-3.5" />
        </span>
        <span
          :class="cn(
            scope.denied
              && 'line-through decoration-zinc-300 dark:decoration-zinc-600',
          )"
        >{{ scope.label }}</span>
        <span v-if="scope.denied" class="ml-auto shrink-0 text-[11px]">Not asked</span>
      </li>
    </ul>

    <button
      :aria-busy="waiting"
      class="mt-4 flex h-10 w-full items-center justify-center rounded-full font-medium text-[14px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden transition-[filter,background-color] duration-300 hover:brightness-125 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 active:brightness-110 disabled:pointer-events-none dark:ring-1 dark:ring-white/15 dark:focus-visible:ring-2 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-900"
      :disabled="step !== 'blocked'"
      :style="{ backgroundColor: linked ? '#047857' : appColor }"
      type="button"
      @click="emit('connect')"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="link"
          :animate="{ opacity: 1, y: 0 }"
          class="flex items-center gap-2 [&_svg]:size-4"
          :exit="{ opacity: 0, y: -6 }"
          :initial="{ opacity: 0, y: 6 }"
          :transition="{ duration: 0.18, ease: EASE_OUT }"
        >
          <template v-if="link === 'waiting'">
            <Spinner />{{ `Waiting for ${app}…` }}
          </template>
          <template v-else-if="link === 'linked'">
            <Check aria-hidden="true" />Connected
          </template>
          <template v-else>
            <component :is="logo" />{{ `Continue with ${app}` }}
          </template>
        </motion.span>
      </AnimatePresence>
    </button>
    <p
      v-if="error && step === 'blocked'"
      class="mt-2 text-center text-[12.5px] text-rose-600 dark:text-rose-400"
      role="alert"
    >
      {{ error }}
    </p>
    <div :class="cn('mt-1 flex justify-center', !canSkip && 'hidden')">
      <button
        class="rounded-full px-3 py-1 text-[12.5px] text-zinc-500 outline-hidden transition-[color,background-color,opacity] duration-150 hover:bg-black/5 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 disabled:opacity-0 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-100"
        :disabled="step !== 'blocked'"
        type="button"
        @click="emit('skip')"
      >
        Not now
      </button>
    </div>
    <p aria-live="polite" class="sr-only">
      {{ waiting ? `Waiting for ${app}` : '' }}{{ linked ? `${app} connected` : '' }}
    </p>
  </div>
</template>
