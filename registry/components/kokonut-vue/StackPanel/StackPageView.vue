<!--
  One page of a Stack Panel: its sections of rows, with titles and footers.
  Ported from Kokonut UI's stack-panel (https://kokonutui.com/docs/navigation/stack-panel, MIT).
-->
<script setup lang="ts">
import type { StackPage, StackRow } from '.'
import StackRowView from './StackRowView.vue'

defineProps<{
  /** The page to draw. */
  page: StackPage
  /** Called with the root element (and null when it goes away), to measure the page. */
  measureRef?: (node: unknown) => void
}>()

const emit = defineEmits<{
  /** A row was pressed; carries the label element the title flies from. */
  open: [row: StackRow, label: HTMLElement]
}>()
</script>

<template>
  <div :ref="measureRef" class="flex flex-col gap-5 px-3 pt-2 pb-4">
    <!-- Sections are a fixed, ordered list. -->
    <section v-for="(section, index) in page.sections" :key="index">
      <h3 v-if="section.title" class="mb-1.5 px-3 font-medium text-xs text-zinc-500 dark:text-zinc-400">
        {{ section.title }}
      </h3>
      <ul class="divide-y divide-zinc-100 overflow-hidden rounded-xl bg-zinc-50 dark:divide-zinc-800/70 dark:bg-zinc-900">
        <li v-for="row in section.rows" :key="row.id">
          <StackRowView :row="row" @open="(r, label) => emit('open', r, label)" />
        </li>
      </ul>
      <p v-if="section.footer" class="mt-1.5 px-3 text-xs text-zinc-500 leading-5 dark:text-zinc-400">
        {{ section.footer }}
      </p>
    </section>
  </div>
</template>
