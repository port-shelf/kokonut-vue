<!--
  Pill: one pill whose width follows its words, so every state change glides.
  Ported from the Pill helper in Kokonut UI's save-status (https://kokonutui.com/docs/feedback/save-status, MIT).
-->
<script setup lang="ts">
import type { SaveState } from './defaults'
import { CloudOff } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { ago, EASE_OUT, NEUTRAL } from './defaults'
import DrawnCheck from './DrawnCheck.vue'
import Roll from './Roll.vue'
import Spinner from './Spinner.vue'

const props = defineProps<{
  /** What the pill reports. */
  state: SaveState
  /** The current time in ms, for the relative "saved ago" text. */
  now: number
}>()

const SKY = 'bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
const PILL_STYLE = { borderRadius: 999 }
const PILL_TRANSITION = { type: 'spring', stiffness: 500, damping: 40 } as const
const LABEL_TRANSITION = { duration: 0.2, ease: EASE_OUT }

const look = computed(() => {
  const { state } = props
  switch (state.kind) {
    case 'saved':
      return {
        key: state.fresh ? 'fresh' : 'saved',
        tone: state.fresh
          ? 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
          : NEUTRAL,
      }
    case 'saving':
      return { key: 'saving', tone: SKY }
    case 'offline':
      return {
        key: 'offline',
        tone: 'bg-orange-500/10 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
      }
    case 'syncing':
      return { key: 'syncing', tone: SKY }
    default:
      return { key: 'editing', tone: NEUTRAL }
  }
})

const savedLabel = computed(() => props.state.kind === 'saved'
  ? props.state.fresh ? 'Saved' : `Saved ${ago(props.state.at, props.now)}`
  : '')
</script>

<template>
  <motion.div
    aria-live="polite"
    :class="cn(
      'flex h-8 items-center overflow-hidden px-3 font-medium text-[12.5px] transition-colors duration-300',
      look.tone,
    )"
    :layout="true"
    role="status"
    :style="PILL_STYLE"
    :transition="PILL_TRANSITION"
  >
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        :key="look.key"
        :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
        class="flex items-center gap-1.5 whitespace-nowrap tabular-nums"
        :exit="{ opacity: 0, y: -8, filter: 'blur(2px)' }"
        :initial="{ opacity: 0, y: 8, filter: 'blur(2px)' }"
        layout="position"
        :transition="LABEL_TRANSITION"
      >
        <DrawnCheck v-if="state.kind === 'saved'" />
        <Spinner v-else-if="state.kind === 'saving' || state.kind === 'syncing'" />
        <CloudOff v-else-if="state.kind === 'offline'" aria-hidden="true" class="size-3.5" />
        <span v-else class="size-1.5 rounded-full bg-current opacity-70" />
        <template v-if="state.kind === 'saved'">
          {{ savedLabel }}
        </template>
        <template v-else-if="state.kind === 'saving'">
          Saving
        </template>
        <template v-else-if="state.kind === 'offline'">
          <template v-if="state.queued > 0">
            <Roll :value="state.queued" /> to sync
          </template><template v-else>
            Offline
          </template>
        </template>
        <template v-else-if="state.kind === 'syncing'">
          Syncing <Roll :value="state.left" />
        </template>
        <template v-else>
          Editing
        </template>
      </motion.span>
    </AnimatePresence>
  </motion.div>
</template>
