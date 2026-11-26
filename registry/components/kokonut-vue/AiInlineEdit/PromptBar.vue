<!--
  The instruction box and the quick actions the bar opens with.
  Ported from the PromptBar helper in Kokonut UI's ai-inline-edit (https://kokonutui.com/docs/ai/ai-inline-edit, MIT).
-->
<script setup lang="ts">
import { ArrowUp } from '@lucide/vue'
import { ACTIONS } from './defaults'

const props = defineProps<{
  instruction: string
  error?: string
  /** Receives the input so the parent can focus it. */
  setInput: (node: unknown) => void
}>()

const emit = defineEmits<{
  /** Called with every keystroke's new text. */
  'update:instruction': [value: string]
  /** Called with the instruction to send. */
  'run': [text: string]
}>()

function submit(): void {
  if (props.instruction.trim()) {
    emit('run', props.instruction.trim())
  }
}
</script>

<template>
  <form
    class="flex h-11 items-center gap-2 pr-1.5 pl-3"
    @submit.prevent="submit"
  >
    <input
      :ref="setInput"
      aria-label="Tell AI how to edit the selection"
      class="min-w-0 flex-1 bg-transparent text-[13px] text-zinc-900 caret-sky-500 outline-hidden placeholder:text-zinc-500 dark:text-zinc-100 dark:caret-sky-400 dark:placeholder:text-zinc-400 [@media(pointer:coarse)]:text-base"
      placeholder="Ask AI to edit…"
      :value="instruction"
      @input="emit('update:instruction', ($event.target as HTMLInputElement).value)"
    >
    <button
      aria-label="Rewrite"
      class="flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-1 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-800 transition-[background-color,opacity] duration-150 hover:bg-zinc-800 active:bg-zinc-700 disabled:opacity-30 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
      :disabled="!instruction.trim()"
      type="submit"
    >
      <ArrowUp class="size-3.5" />
    </button>
  </form>
  <p
    v-if="error"
    class="px-3 pb-2 text-[12px] text-rose-600 dark:text-rose-400"
    role="alert"
  >
    {{ error }}
  </p>
  <div class="flex flex-wrap gap-1 border-black/[0.06] border-t p-1.5 dark:border-white/[0.08]">
    <button
      v-for="action in ACTIONS"
      :key="action.id"
      class="h-7 rounded-full px-3 text-[12px] text-zinc-600 outline-hidden ring-1 ring-black/[0.08] ring-inset transition-colors duration-100 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-500 active:bg-zinc-200 dark:text-zinc-300 dark:ring-white/10 dark:focus-visible:bg-white/[0.07] dark:focus-visible:ring-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-white"
      type="button"
      @click="emit('run', action.label)"
    >
      {{ action.label }}
    </button>
  </div>
</template>
