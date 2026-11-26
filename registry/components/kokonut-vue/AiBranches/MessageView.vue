<!--
  One message: a reply, or a user bubble with its edit and version controls.
  Ported from the MessageView helper in Kokonut UI's ai-branches (https://kokonutui.com/docs/ai/ai-branches, MIT).
-->
<script setup lang="ts">
import type { BranchControl, BranchNode } from '.'
import { ChevronLeft, ChevronRight, Pencil } from '@lucide/vue'
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import EditBox from './EditBox.vue'
import { focusWhenAttached, WORD_GAP } from './utils'

const props = defineProps<{
  node: BranchNode
  siblings: string[]
  editing: boolean
  /** Takes focus on mount: the pager arrow or Edit that brought it here. */
  focus?: BranchControl
  lit: boolean
  words?: number
}>()

const emit = defineEmits<{
  focused: []
  edit: []
  cancel: []
  submit: [text: string]
  step: [by: number]
}>()

const editEl = useTemplateRef<HTMLButtonElement>('editBtn')
const prevEl = useTemplateRef<HTMLButtonElement>('prevBtn')
const nextEl = useTemplateRef<HTMLButtonElement>('nextBtn')
let wasEditing = props.editing

function takeFocus(): void {
  const focus = props.focus
  if (!focus) {
    return
  }
  // At the first or last version that arrow is disabled; use the other.
  const order = focus === 'edit'
    ? [editEl]
    : [
        focus === 'prev' ? prevEl : nextEl,
        focus === 'prev' ? nextEl : prevEl,
        editEl,
      ]
  const target = order
    .map(ref => ref.value)
    .find(button => button && !button.disabled)
  if (target) {
    focusWhenAttached(target)
  }
  emit('focused')
}
onMounted(takeFocus)
watch(() => props.focus, takeFocus, { flush: 'post' })

// Cancelling unmounts the text box, so focus goes back to Edit.
watch(() => props.editing, (editing) => {
  if (wasEditing && !editing) {
    editEl.value?.focus()
  }
  wasEditing = editing
}, { flush: 'post' })

const text = computed(() => props.words === undefined
  ? props.node.text
  : props.node.text.split(WORD_GAP).slice(0, props.words).join(''))
const index = computed(() => props.siblings.indexOf(props.node.id))
</script>

<template>
  <p
    v-if="node.role === 'assistant'"
    :class="cn(
      '-mx-2 whitespace-pre-line rounded-lg px-2 py-1 text-[14px] leading-relaxed transition-colors duration-150',
      node.error
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-zinc-700 dark:text-zinc-300',
      lit && 'bg-violet-500/[0.06] dark:bg-violet-400/[0.08]',
    )"
    :role="node.error ? 'alert' : undefined"
  >
    {{ text }}<span
      v-if="words !== undefined"
      aria-hidden="true"
      class="ml-0.5 inline-block h-3.5 w-1.5 translate-y-[2px] animate-pulse rounded-[2px] bg-zinc-700 dark:bg-zinc-300"
    />
  </p>
  <div v-else class="group flex flex-col items-end gap-1">
    <EditBox
      v-if="editing"
      :initial="node.text"
      @cancel="emit('cancel')"
      @submit="(value: string) => emit('submit', value)"
    />
    <p
      v-else
      :class="cn(
        'max-w-[85%] text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug transition-colors duration-150 dark:bg-zinc-800 dark:text-zinc-100',
        lit && 'bg-violet-100 dark:bg-violet-500/20',
      )"
    >
      {{ node.text }}
    </p>
    <div v-if="!editing" class="flex h-6 items-center gap-0.5 text-zinc-500 dark:text-zinc-400">
      <button
        ref="editBtn"
        aria-label="Edit message"
        class="flex size-6 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 opacity-0 transition-[opacity,color,background-color] duration-150 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:opacity-100 group-hover:opacity-100 dark:hover:bg-white/[0.07] dark:hover:text-zinc-200 [@media(hover:none)]:opacity-100"
        type="button"
        @click="emit('edit')"
      >
        <Pencil class="size-3" />
      </button>
      <template v-if="siblings.length > 1">
        <button
          ref="prevBtn"
          aria-label="Previous version"
          class="flex size-6 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 transition-colors duration-150 enabled:hover:bg-zinc-100 enabled:hover:text-zinc-700 disabled:opacity-40 dark:enabled:hover:bg-white/[0.07] dark:enabled:hover:text-zinc-200"
          :disabled="index === 0"
          type="button"
          @click="emit('step', -1)"
        >
          <ChevronLeft class="size-3.5" />
        </button>
        <span class="min-w-7 text-center font-mono text-[11px] tabular-nums">
          {{ `${index + 1}/${siblings.length}` }}
        </span>
        <button
          ref="nextBtn"
          aria-label="Next version"
          class="flex size-6 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 transition-colors duration-150 enabled:hover:bg-zinc-100 enabled:hover:text-zinc-700 disabled:opacity-40 dark:enabled:hover:bg-white/[0.07] dark:enabled:hover:text-zinc-200"
          :disabled="index === siblings.length - 1"
          type="button"
          @click="emit('step', 1)"
        >
          <ChevronRight class="size-3.5" />
        </button>
      </template>
    </div>
  </div>
</template>
