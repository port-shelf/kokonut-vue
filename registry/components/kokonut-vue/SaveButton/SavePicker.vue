<!--
  The collection picker inside the Save Button's panel.
  Part of the Save Button, ported from Kokonut UI's save-button (https://kokonutui.com/docs/buttons/save-button, MIT).
-->
<script setup lang="ts">
import type { SaveCollection } from '.'
import { Check, Plus } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Collections to choose from. */
  collections: SaveCollection[]
  /** Id of the collection the item is saved in, if any. */
  savedTo: string | null
}>()

const emit = defineEmits<{
  /** Called with a collection id when one is picked. */
  move: [id: string]
  /** Called when the new-collection form is submitted. */
  create: []
}>()

/** The text of the new-collection input. */
const draft = defineModel<string>('draft', { required: true })

const EASE_OUT = [0.23, 1, 0.32, 1] as const

function countFor(collection: SaveCollection, savedTo: string | null): number {
  return collection.count + (savedTo === collection.id ? 1 : 0)
}
</script>

<template>
  <div class="p-1.5">
    <p class="px-2 pt-1.5 pb-1 text-[11px] text-zinc-400 dark:text-zinc-500">
      Save to
    </p>
    <ul class="max-h-56 overflow-y-auto">
      <li v-for="collection in collections" :key="collection.id">
        <button
          :aria-current="collection.id === savedTo ? 'true' : 'false'"
          class="flex h-11 w-full items-center gap-2.5 rounded-xl px-2 text-left text-sm outline-none transition-colors duration-150 hover:bg-zinc-100 focus-visible:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-inset dark:focus-visible:bg-zinc-900 dark:focus-visible:ring-zinc-400 dark:hover:bg-zinc-900"
          type="button"
          @click="emit('move', collection.id)"
        >
          <span :class="cn('size-7 shrink-0 rounded-lg', collection.color)" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-zinc-900 dark:text-zinc-100">
              {{ collection.name }}
            </span>
            <span class="block text-[11px] text-zinc-400 tabular-nums dark:text-zinc-500">
              {{ countFor(collection, savedTo) }} saved
            </span>
          </span>
          <Check
            v-if="collection.id === savedTo"
            aria-hidden="true"
            class="size-4 text-zinc-900 dark:text-zinc-100"
            :stroke-width="2.5"
          />
        </button>
      </li>
    </ul>
    <form
      class="mt-1 flex h-11 items-center gap-2.5 rounded-xl border-zinc-100 border-t px-2 pt-1 dark:border-zinc-900"
      @submit.prevent="emit('create')"
    >
      <span class="flex size-7 shrink-0 items-center justify-center rounded-lg border border-zinc-300 border-dashed text-zinc-400 dark:border-zinc-700">
        <Plus aria-hidden="true" class="size-3.5" />
      </span>
      <input
        v-model="draft"
        aria-label="New collection"
        class="min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100 dark:placeholder:text-zinc-500"
        placeholder="New collection"
      >
      <AnimatePresence :initial="false">
        <motion.button
          v-if="draft.trim()"
          key="create"
          :animate="{ opacity: 1, x: 0 }"
          class="h-7 shrink-0 rounded-full bg-zinc-900 px-2.5 font-medium text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900"
          :exit="{ opacity: 0, x: 4 }"
          :initial="{ opacity: 0, x: 4 }"
          :transition="{ duration: 0.14, ease: EASE_OUT }"
          type="submit"
        >
          Create
        </motion.button>
      </AnimatePresence>
    </form>
  </div>
</template>
