<script setup lang="ts">
import type { ToolCall } from '.'
import { ref, useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import HoldToAllow from './HoldToAllow.vue'
import ToolIcon from './ToolIcon.vue'
import ToolInput from './ToolInput.vue'
import { toolTint } from './utils'

defineProps<{
  call: ToolCall
}>()

const emit = defineEmits<{
  /** The user allowed or denied the call. */
  respond: [approved: boolean, always: boolean]
}>()

const always = ref(false)
const alwaysId = useId()
const titleId = useId()
</script>

<template>
  <!-- Escape bubbles up from the card's own buttons and checkbox. -->
  <!-- eslint-disable-next-line vue-a11y/no-noninteractive-element-interactions, vue-a11y/no-static-element-interactions -->
  <section
    :aria-labelledby="titleId"
    class="rounded-xl bg-white p-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] outline-hidden ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10"
    :data-call-id="call.id"
    tabindex="-1"
    @keydown.esc="emit('respond', false, false)"
  >
    <header class="mb-2.5 flex items-center gap-2">
      <span
        :class="cn(
          'flex size-4 shrink-0 items-center justify-center',
          call.destructive
            ? 'text-red-600 dark:text-red-400'
            : toolTint(call.tool),
        )"
      >
        <ToolIcon :call="call" />
      </span>
      <h2
        :id="titleId"
        class="font-medium text-sm text-zinc-900 dark:text-zinc-100"
      >
        {{ call.title }}
      </h2>
      <span class="font-mono text-xs text-zinc-500 dark:text-zinc-400">
        {{ call.tool }}
      </span>
      <span
        v-if="call.destructive"
        class="ml-auto rounded-full bg-red-50 px-2 py-0.5 font-medium text-[11px] text-red-700 dark:bg-red-500/10 dark:text-red-400"
      >
        Destructive
      </span>
    </header>
    <ToolInput :input="call.input" />
    <p
      v-if="call.reason"
      class="mt-2 text-xs text-zinc-500 leading-relaxed dark:text-zinc-400"
    >
      {{ call.reason }}
    </p>
    <div class="mt-3 flex flex-wrap items-center gap-2">
      <span v-if="call.destructive" class="text-xs text-zinc-500 dark:text-zinc-400">
        Asks every time
      </span>
      <!-- eslint-disable-next-line vue-a11y/label-has-for -- the id is generated per instance -->
      <label
        v-else
        class="flex cursor-pointer select-none items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400"
        :for="alwaysId"
      >
        <input
          :id="alwaysId"
          v-model="always"
          class="peer sr-only"
          type="checkbox"
        >
        <span
          aria-hidden="true"
          class="flex size-4 items-center justify-center rounded-[5px] bg-white ring-1 ring-zinc-300 ring-inset transition-colors duration-150 ease-out peer-checked:bg-zinc-900 peer-checked:ring-zinc-900 peer-focus-visible:outline-2 peer-focus-visible:outline-zinc-500 peer-focus-visible:outline-offset-2 dark:peer-focus-visible:outline-zinc-400 dark:bg-transparent dark:ring-zinc-600 dark:peer-checked:bg-white dark:peer-checked:ring-white"
        >
          <svg
            aria-hidden="true"
            class="size-3 text-white dark:text-zinc-900"
            fill="none"
            viewBox="0 0 12 12"
          >
            <path
              d="M2.5 6.2 5 8.5l4.5-5"
              pathLength="1"
              stroke="currentColor"
              stroke-dasharray="1"
              :stroke-dashoffset="always ? 0 : 1"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.6"
              :style="{
                transition: `stroke-dashoffset ${always ? 200 : 100}ms cubic-bezier(0.23, 1, 0.32, 1)`,
              }"
            />
          </svg>
        </span>
        {{ `Don't ask again for ` }}<code class="font-mono">{{ call.tool }}</code>
      </label>
      <div class="ml-auto flex items-center gap-1.5">
        <button
          class="h-8 rounded-full px-3.5 text-sm text-zinc-600 outline-hidden transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 active:bg-zinc-200 dark:text-zinc-300 dark:focus-visible:ring-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
          type="button"
          @click="emit('respond', false, false)"
        >
          Deny
        </button>
        <HoldToAllow v-if="call.destructive" @confirm="emit('respond', true, false)" />
        <button
          v-else
          class="h-8 rounded-full bg-zinc-900 px-4 font-medium text-sm text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-1 dark:focus-visible:ring-zinc-400/60 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:focus-visible:ring-offset-zinc-900 dark:hover:bg-zinc-200"
          type="button"
          @click="emit('respond', true, always)"
        >
          Allow
        </button>
      </div>
    </div>
  </section>
</template>
