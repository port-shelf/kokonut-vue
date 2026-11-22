<!--
  Status Island demo: a playground where each button starts a pretend task that reports to the island.
  Ported from the default export (StatusIslandDemo) of Kokonut UI's status-island (https://kokonutui.com/docs/navigation/status-island, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { IslandTask } from '.'
import { onBeforeUnmount, shallowRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import StatusIsland from './StatusIsland.vue'

export interface StatusIslandDemoProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

type DemoKind = 'upload' | 'export' | 'archive' | 'sync'

const props = defineProps<StatusIslandDemoProps>()

const DEMO_ACTIONS: { kind: DemoKind, label: string }[] = [
  { kind: 'upload', label: 'Upload photos' },
  { kind: 'export', label: 'Export report' },
  { kind: 'archive', label: 'Archive thread' },
  { kind: 'sync', label: 'Sync calendar' },
]

const tasks = shallowRef<IslandTask[]>([])
const timers = new Set<number>()
let counter = 0

onBeforeUnmount(() => {
  for (const timer of timers) {
    window.clearInterval(timer)
    window.clearTimeout(timer)
  }
})

function update(id: string, patch: Partial<IslandTask>): void {
  tasks.value = tasks.value.map(task => task.id === id ? { ...task, ...patch } : task)
}

function remove(id: string): void {
  tasks.value = tasks.value.filter(task => task.id !== id)
}

function later(fn: () => void, ms: number): void {
  const timer = window.setTimeout(() => {
    timers.delete(timer)
    fn()
  }, ms)
  timers.add(timer)
}

function run(id: string, options: { speed: number, failAt?: number, onDone: () => void }): void {
  let progress = 0
  const timer = window.setInterval(() => {
    progress = Math.min(1, progress + options.speed * (0.5 + Math.random()))
    if (options.failAt !== undefined && progress >= options.failAt) {
      window.clearInterval(timer)
      timers.delete(timer)
      update(id, {
        status: 'error',
        label: 'Sync failed',
        detail: 'Calendar offline',
        progress: undefined,
        action: {
          label: 'Retry',
          onClick: () => {
            update(id, {
              status: 'running',
              label: 'Syncing calendar',
              detail: undefined,
              progress: 0,
              action: undefined,
            })
            run(id, { speed: options.speed, onDone: options.onDone })
          },
        },
      })
      return
    }
    update(id, { progress })
    if (progress >= 1) {
      window.clearInterval(timer)
      timers.delete(timer)
      later(options.onDone, 250)
    }
  }, 180)
  timers.add(timer)
}

function start(kind: DemoKind): void {
  counter += 1
  const id = `${kind}-${counter}`
  if (kind === 'archive') {
    tasks.value = [
      ...tasks.value,
      {
        id,
        status: 'done',
        label: 'Thread archived',
        action: {
          label: 'Undo',
          onClick: () => update(id, {
            label: 'Thread restored',
            action: undefined,
          }),
        },
      },
    ]
    return
  }
  if (kind === 'upload') {
    tasks.value = [
      ...tasks.value,
      {
        id,
        status: 'running',
        label: 'Uploading',
        detail: '12 photos',
        progress: 0,
      },
    ]
    run(id, {
      speed: 0.045,
      onDone: () => update(id, {
        status: 'done',
        label: '12 photos uploaded',
        detail: undefined,
        action: { label: 'View', onClick: () => remove(id) },
      }),
    })
    return
  }
  if (kind === 'export') {
    tasks.value = [
      ...tasks.value,
      { id, status: 'running', label: 'Exporting report', progress: 0 },
    ]
    run(id, {
      speed: 0.07,
      onDone: () => update(id, {
        status: 'done',
        label: 'Report ready',
        detail: 'Q3.csv',
        action: { label: 'Open', onClick: () => remove(id) },
      }),
    })
    return
  }
  tasks.value = [
    ...tasks.value,
    { id, status: 'running', label: 'Syncing calendar', progress: 0 },
  ]
  run(id, {
    speed: 0.06,
    failAt: counter % 2 === 0 ? undefined : 0.62,
    onDone: () => update(id, {
      status: 'done',
      label: 'Calendar synced',
      detail: undefined,
      action: undefined,
    }),
  })
}
</script>

<template>
  <div
    :class="cn(
      'relative flex h-[360px] w-full max-w-2xl flex-col items-center justify-between py-6',
      props.class,
    )"
  >
    <div class="flex flex-wrap justify-center gap-2 px-4">
      <button
        v-for="action in DEMO_ACTIONS"
        :key="action.kind"
        class="h-8 rounded-full border border-zinc-200 bg-white px-3.5 font-medium text-[13px] text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:active:bg-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-white"
        type="button"
        @click="start(action.kind)"
      >
        {{ action.label }}
      </button>
    </div>
    <p v-if="tasks.length === 0" class="text-sm text-zinc-500 dark:text-zinc-400">
      Start a task, then hover the island
    </p>
    <StatusIsland :tasks="tasks" @dismiss="remove" />
  </div>
</template>
