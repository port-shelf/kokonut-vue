<!--
  The text box a user message turns into while it is edited.
  Ported from the EditBox helper in Kokonut UI's ai-branches (https://kokonutui.com/docs/ai/ai-branches, MIT).
-->
<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'

const props = defineProps<{
  /** The text to start editing from. */
  initial: string
}>()

const emit = defineEmits<{
  /** Called when the edit is dropped. */
  cancel: []
  /** Called with the edited text. */
  submit: [text: string]
}>()

const draft = ref(props.initial)
const el = useTemplateRef<HTMLTextAreaElement>('box')

onMounted(() => {
  el.value?.focus()
  el.value?.setSelectionRange(el.value.value.length, el.value.value.length)
})

function onKeyDown(event: KeyboardEvent): void {
  // Enter that confirms an IME candidate must not send.
  if (event.isComposing) {
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    emit('submit', draft.value)
  }
  else if (event.key === 'Escape') {
    emit('cancel')
  }
}
</script>

<template>
  <div class="w-full max-w-[85%] rounded-2xl bg-zinc-100 p-2 dark:bg-zinc-800">
    <textarea
      ref="box"
      v-model="draft"
      aria-label="Edit message"
      class="block w-full resize-none bg-transparent px-1.5 py-1 text-[14px] text-zinc-900 leading-snug caret-violet-500 outline-hidden dark:text-zinc-100 dark:caret-violet-400 [@media(pointer:coarse)]:text-base"
      rows="2"
      @keydown="onKeyDown"
    />
    <div class="mt-1 flex items-center justify-between gap-2">
      <p class="pl-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
        Sending starts a new branch
      </p>
      <div class="flex gap-1.5">
        <button
          class="h-7 rounded-full px-2.5 text-[12px] text-zinc-600 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 transition-colors duration-150 hover:bg-white hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.07] dark:hover:text-white"
          type="button"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          class="h-7 rounded-full bg-zinc-900 px-2.5 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 font-medium text-[12px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] transition-colors duration-150 hover:bg-zinc-800 active:bg-zinc-700 disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
          :disabled="!draft.trim()"
          type="button"
          @click="emit('submit', draft)"
        >
          Send
        </button>
      </div>
    </div>
  </div>
</template>
