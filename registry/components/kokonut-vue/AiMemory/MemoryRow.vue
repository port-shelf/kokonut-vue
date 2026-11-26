<!--
  One saved memory: its text and date, with Edit and Forget. Edit turns the text into an input.
  Ported from the MemoryRow helper in Kokonut UI's ai-memory (https://kokonutui.com/docs/ai/ai-memory, MIT).
-->
<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { Row } from './utils'
import { Check, Pencil, Trash2 } from '@lucide/vue'
import { motion } from 'motion-v'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** The memory. */
  row: Row
  /** Briefly highlighted, after its "Saved to memory" line is pressed. */
  flash: boolean
}>()

const emit = defineEmits<{
  /** Called with the new text when an edit is saved. */
  edit: [text: string]
  /** Called when Forget is pressed. */
  forget: []
}>()

const editing = ref(false)
const value = ref(props.row.text)
const inputEl = useTemplateRef<HTMLInputElement>('input')
const rowEl = useTemplateRef<ComponentPublicInstance>('row')
const editEl = useTemplateRef<HTMLButtonElement>('edit')
const replaced = computed(() => props.row.state === 'replaced')
/** Set once an edit ends, so the blur that follows can't save it again. */
let finished = false

// Tapping "Saved to memory" in the chat brings the fact into view.
watch(() => props.flash, (on) => {
  if (on) {
    (rowEl.value?.$el as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
}, { flush: 'post' })

// Enter or Escape closes the field; Edit takes focus back once it returns.
let refocus = false
// v-model writes the input's value in its own post-render hook, so wait for it before selecting.
watch(editing, async (on) => {
  if (on) {
    finished = false
    await nextTick()
    inputEl.value?.focus()
    inputEl.value?.select()
  }
  else if (refocus) {
    refocus = false
    editEl.value?.focus()
  }
}, { flush: 'post' })

function save(): void {
  if (finished) {
    return
  }
  finished = true
  const text = value.value.trim()
  if (text && text !== props.row.text) {
    emit('edit', text)
  }
  else {
    value.value = props.row.text
  }
  editing.value = false
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.isComposing) {
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    refocus = true
    save()
  }
  else if (event.key === 'Escape') {
    event.preventDefault()
    refocus = true
    finished = true
    value.value = props.row.text
    editing.value = false
  }
}

const icon
  = 'flex size-6 shrink-0 items-center justify-center rounded-full text-zinc-500 outline-hidden transition-colors duration-100 hover:bg-zinc-900/[0.06] hover:text-zinc-800 focus-visible:bg-zinc-900/[0.06] focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:text-zinc-800 active:bg-zinc-900/[0.1] dark:focus-visible:ring-zinc-400 dark:text-zinc-500 dark:active:bg-white/15 dark:focus-visible:bg-white/10 dark:focus-visible:text-zinc-100 dark:hover:bg-white/10 dark:hover:text-zinc-100'
</script>

<template>
  <motion.li
    ref="row"
    :animate="{ opacity: 1, height: 'auto' }"
    class="overflow-hidden"
    :data-memory="row.id"
    :exit="{ opacity: 0, height: 0, transition: { duration: 0.2 } }"
    :initial="{ opacity: 0, height: 0 }"
    :transition="{ duration: 0.28, ease: EASE_OUT }"
  >
    <div
      :class="cn(
        'group/mem flex min-h-8 items-center gap-1 rounded-xl py-1 pr-1 pl-2 transition-colors duration-700',
        row.state === 'new'
          && 'bg-emerald-500/[0.1] duration-200 dark:bg-emerald-400/[0.12]',
        flash && 'bg-zinc-900/[0.06] duration-150 dark:bg-white/[0.08]',
      )"
    >
      <input
        v-if="editing"
        ref="input"
        v-model="value"
        aria-label="Edit memory"
        class="h-6 min-w-0 flex-1 rounded-md bg-white px-1.5 text-[12.5px] text-zinc-900 outline-hidden ring-1 ring-black/10 dark:bg-zinc-800 dark:text-zinc-100 dark:ring-white/15"
        @blur="save"
        @keydown="onKeyDown"
      >
      <p v-else class="min-w-0 flex-1 text-[12.5px] leading-snug">
        <span
          :class="cn(
            'bg-no-repeat transition-[background-size,color] duration-[400ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
            'bg-[length:0%_1px] bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_55%]',
            replaced
              ? 'bg-[length:100%_1px] text-zinc-500 dark:text-zinc-400'
              : 'text-zinc-700 dark:text-zinc-200',
          )"
        >{{ row.text }}</span>
        <span class="ml-1.5 whitespace-nowrap text-[11px] text-zinc-600 dark:text-zinc-400">{{ replaced ? 'Replaced' : row.saved }}</span>
      </p>
      <Check
        v-if="row.state === 'new' && !editing"
        aria-label="Just saved"
        class="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
      />
      <div
        v-if="!(replaced || editing)"
        class="flex shrink-0 opacity-100 transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-within:opacity-100 [@media(hover:hover)]:group-hover/mem:opacity-100"
      >
        <button
          ref="edit"
          :aria-label="`Edit “${row.text}”`"
          :class="icon"
          type="button"
          @click="editing = true"
        >
          <Pencil class="size-3" />
        </button>
        <button
          :aria-label="`Forget “${row.text}”`"
          :class="icon"
          type="button"
          @click="emit('forget')"
        >
          <Trash2 class="size-3" />
        </button>
      </div>
    </div>
  </motion.li>
</template>
