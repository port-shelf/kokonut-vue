<!--
  Row: one project in the list. Its contents arrive just after the card lands, and the oldest row shares a layout id with the drawing's card.
  Ported from the Row helper in Kokonut UI's empty-state (https://kokonutui.com/docs/feedback/empty-state, MIT).
-->
<script setup lang="ts">
import type { EmptyProject } from './defaults'
import { FolderGit2, Trash2 } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import { EASE_OUT, IMPORT_MS, MORPH, REVEAL, ROW_TILE, TILE } from './defaults'

const props = defineProps<{
  /** The project to draw. */
  project: EmptyProject
  /** Whether the name is being edited. */
  editing: boolean
  /** Whether the project is still being copied over. */
  importing: boolean
  /** Set on the oldest row, so the drawing's card turns into it. */
  layoutId?: string
}>()

const emit = defineEmits<{
  /** Called with the new name when the name field loses focus. */
  rename: [name: string]
  /** Called when the delete button is pressed. */
  delete: []
}>()

const ROW_EXIT = { opacity: 0, scale: 0.97, transition: { duration: 0.15 } }
const ROW_ENTER = { opacity: 0, scale: 0.97 }
const ROW_STYLE = { borderRadius: 14 }
const CONTENT_TRANSITION = { staggerChildren: 0.04, delayChildren: 0.08 }
const TILE_STYLE = { background: TILE }
const LETTER_TILE_STYLE = { background: ROW_TILE }
const META_TRANSITION = { duration: 0.2, ease: EASE_OUT }
const META_ANIMATE = { opacity: 1, y: 0, filter: 'blur(0px)' }
const META_EXIT = { opacity: 0, y: -4, filter: 'blur(2px)' }
const META_INITIAL = { opacity: 0, y: 4, filter: 'blur(2px)' }
const BAR_EXIT = { opacity: 0, transition: { duration: 0.3 } }
const BAR_TRANSITION = {
  duration: IMPORT_MS / 1000,
  ease: [0.33, 0.6, 0.4, 1] as [number, number, number, number],
}

const inputRef = useTemplateRef<HTMLInputElement>('input')

// The field is uncontrolled: it starts from the name and keeps what you type.
function startEditing(): void {
  const input = inputRef.value
  if (input) {
    input.value = props.project.name
    input.focus()
    input.select()
  }
}

onMounted(() => {
  if (props.editing)
    startEditing()
})

watch(() => props.editing, (editing) => {
  if (editing)
    startEditing()
}, { flush: 'post' })

const meta = computed(() => {
  if (props.importing)
    return 'Copying 142 files from GitHub'
  if (props.project.from === 'github')
    return 'Imported from GitHub · 142 files'
  return 'Created just now'
})

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === 'Escape')
    (event.currentTarget as HTMLInputElement).blur()
}
</script>

<template>
  <motion.li
    :animate="{ opacity: 1, scale: 1 }"
    class="group relative flex h-14 items-center gap-3 overflow-hidden px-2 hover:bg-zinc-50 active:bg-zinc-100 dark:hover:bg-zinc-900/60"
    :exit="ROW_EXIT"
    :initial="layoutId ? false : ROW_ENTER"
    :layout="true"
    :layout-id="layoutId"
    :style="ROW_STYLE"
    :transition="MORPH"
  >
    <!-- The row's contents arrive just after the card lands. -->
    <motion.span
      animate="shown"
      class="flex min-w-0 flex-1 items-center gap-3"
      initial="hidden"
      layout="position"
      :transition="CONTENT_TRANSITION"
    >
      <motion.span
        class="flex size-9 shrink-0 items-center justify-center rounded-xl text-white"
        :style="LETTER_TILE_STYLE"
        :variants="REVEAL"
      >
        <FolderGit2 v-if="project.from === 'github'" aria-hidden="true" class="size-4" />
        <span v-else class="font-semibold text-[14px]">{{ project.name.charAt(0).toUpperCase() }}</span>
      </motion.span>
      <motion.span class="min-w-0 flex-1" :variants="REVEAL">
        <input
          v-if="editing"
          ref="input"
          aria-label="Project name"
          class="w-full rounded-md bg-transparent font-medium text-[16px] outline-hidden ring-1 ring-zinc-500 ring-offset-2 ring-offset-white sm:text-[14px] dark:ring-offset-zinc-950"
          @blur="emit('rename', ($event.currentTarget as HTMLInputElement).value)"
          @keydown="onKeyDown"
        >
        <span v-else class="block truncate font-medium text-[14px]">{{ project.name }}</span>
        <span class="relative block h-[18px] text-[12px] text-zinc-500 group-active:text-zinc-600 dark:text-zinc-400">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              :key="meta"
              :animate="META_ANIMATE"
              class="block truncate"
              :exit="META_EXIT"
              :initial="META_INITIAL"
              :transition="META_TRANSITION"
            >
              {{ meta }}
            </motion.span>
          </AnimatePresence>
        </span>
      </motion.span>
    </motion.span>
    <button
      :aria-label="`Delete ${project.name}`"
      class="flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-500 outline-hidden transition-[opacity,color] duration-150 hover:text-rose-500 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-400 dark:hover:text-rose-500 dark:focus-visible:ring-zinc-400 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
      :disabled="importing"
      type="button"
      @click="emit('delete')"
    >
      <Trash2 aria-hidden="true" class="size-4" />
    </button>

    <!-- Import progress runs along the bottom of the row. -->
    <AnimatePresence>
      <motion.span
        v-if="importing"
        key="progress"
        :animate="{ scaleX: 1 }"
        aria-hidden="true"
        class="absolute inset-x-2 bottom-0 h-[2px] origin-left rounded-full"
        :exit="BAR_EXIT"
        :initial="{ scaleX: 0 }"
        :style="TILE_STYLE"
        :transition="BAR_TRANSITION"
      />
    </AnimatePresence>
  </motion.li>
</template>
