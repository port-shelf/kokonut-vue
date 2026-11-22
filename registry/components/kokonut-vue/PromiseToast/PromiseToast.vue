<!--
  Promise Toast: a toast that follows a task. The ring spins while it works, closes into a check or a warning when it lands, and offers Undo or Retry. Toasts stack, fan out on hover and swipe away.
  Ported from Kokonut UI's promise-toast (https://kokonutui.com/docs/feedback/promise-toast, MIT).
  This file is the demo (upstream's default export): three tasks to run, and the toaster they land in.
-->
<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import type { PromiseToaster, ToastTask } from './usePromiseToast'
import { Download, Globe, UserPlus } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Toaster from './Toaster.vue'
import { usePromiseToast } from './usePromiseToast'

export interface PromiseToastProps {
  /** Extra classes merged onto the card. */
  class?: HTMLAttributes['class']
}

const props = defineProps<PromiseToastProps>()

const WORK_MS = 1800

function wait(ms: number): Promise<unknown> {
  return new Promise(r => setTimeout(r, ms))
}

/** Demo work that counts up to `total` over `ms`, easing out. */
function countTo(total: number, ms: number): ToastTask<void> {
  return async (report) => {
    const steps = 24
    for (let i = 1; i <= steps; i++) {
      await wait(ms / steps)
      report(Math.round(total * (1 - (1 - i / steps) ** 2)))
    }
  }
}

interface DemoTask {
  label: string
  icon: Component
  note?: string
  run: (toaster: PromiseToaster) => void
}

const DEMO_TASKS: DemoTask[] = [
  {
    label: 'Publish site',
    icon: Globe,
    run: ({ show }) =>
      show(countTo(24, WORK_MS), {
        loading: 'Publishing changes',
        count: { total: 24, unit: 'pages', verb: 'Building' },
        success: ['Published', 'kokonut.dev is live'],
        error: 'Couldn’t publish',
        undo: {
          run: () => wait(900),
          loading: ['Reverting', 'Putting the last version back'],
          success: ['Reverted', 'The previous version is live again'],
        },
      }),
  },
  {
    label: 'Invite Maya',
    icon: UserPlus,
    note: 'fails once',
    run: ({ show }) => {
      let tries = 0
      show(
        async () => {
          tries += 1
          await wait(tries === 1 ? WORK_MS * 0.7 : WORK_MS)
          if (tries === 1)
            throw new Error('The mail server timed out')
        },
        {
          loading: 'Sending invite',
          waiting: 'maya@studio.co',
          success: ['Invite sent', 'Maya can join the workspace'],
          error: e => ['Invite failed', (e as Error).message],
        },
      )
    },
  },
  {
    label: 'Export CSV',
    icon: Download,
    run: ({ show }) =>
      show(countTo(1284, WORK_MS), {
        loading: 'Exporting orders',
        count: { total: 1284, unit: 'rows', verb: 'Writing' },
        success: ['Export ready', 'orders-november.csv · 212 KB'],
        error: 'Export failed',
      }),
  },
]

const toaster = usePromiseToast()
</script>

<template>
  <div
    :class="cn(
      'relative w-full max-w-sm overflow-hidden rounded-[28px] border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div class="p-5">
      <p class="text-[13px] text-zinc-500 dark:text-zinc-400">
        Run a task
      </p>
      <div class="mt-3 flex flex-col gap-2">
        <button
          v-for="task in DEMO_TASKS"
          :key="task.label"
          class="flex h-11 items-center gap-3 rounded-2xl bg-zinc-100 px-3.5 text-left text-[14px] outline-hidden transition-colors duration-150 hover:bg-zinc-200 focus-visible:ring-2 focus-visible:ring-zinc-500 active:bg-zinc-300 dark:bg-zinc-900 dark:focus-visible:ring-zinc-400 dark:active:bg-zinc-700 dark:hover:bg-zinc-800"
          type="button"
          @click="task.run(toaster)"
        >
          <span class="text-zinc-500 dark:text-zinc-400">
            <component :is="task.icon" aria-hidden="true" class="size-4" />
          </span>
          {{ task.label }}
          <span v-if="task.note" class="ml-auto text-[12px] text-zinc-600 dark:text-zinc-300">{{ task.note }}</span>
        </button>
      </div>
    </div>

    <div class="relative mx-3 mb-3">
      <AnimatePresence>
        <motion.p
          v-if="toaster.toasts.length === 0"
          :animate="{ opacity: 1 }"
          class="pointer-events-none absolute inset-x-0 bottom-6 text-center text-[12.5px] text-zinc-500 dark:text-zinc-400"
          :exit="{ opacity: 0, transition: { duration: 0.1 } }"
          :initial="{ opacity: 0 }"
          :transition="{ duration: 0.3, delay: 0.2 }"
        >
          Toasts land here
        </motion.p>
      </AnimatePresence>
      <Toaster :toaster="toaster" />
    </div>
  </div>
</template>
