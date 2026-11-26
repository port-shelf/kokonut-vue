<!--
  Round previous / next button under the book.
  Part of Page Flip, ported from Kokonut UI's page-flip (https://kokonutui.com/docs/cards/page-flip, MIT).
-->
<script setup lang="ts">
defineProps<{
  /** Accessible name of the button. */
  label: string
  /** Looks and reports disabled, but stays focusable so the arrow keys keep working. */
  disabled: boolean
}>()

const emit = defineEmits<{
  /** Called when the button is pressed while enabled. */
  click: []
  /** Called for every key pressed on the button. */
  keydown: [event: KeyboardEvent]
}>()

defineSlots<{
  /** Path data for the 16x16 icon. */
  default?: () => unknown
}>()
</script>

<template>
  <!-- aria-disabled, not disabled: the last press keeps focus on the button, so the arrow keys keep working. -->
  <button
    :aria-disabled="disabled || undefined"
    :aria-label="label"
    class="flex size-8 items-center justify-center rounded-full text-zinc-600 ring-1 ring-black/10 transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-700 dark:focus-visible:ring-emerald-700 aria-disabled:cursor-default aria-disabled:text-zinc-300 aria-disabled:hover:bg-transparent aria-disabled:hover:text-zinc-300 dark:text-zinc-300 dark:ring-white/15 dark:aria-disabled:text-zinc-600 dark:hover:bg-white/10 dark:hover:text-white dark:aria-disabled:hover:bg-transparent dark:aria-disabled:hover:text-zinc-600"
    type="button"
    @click="disabled ? undefined : emit('click')"
    @keydown="emit('keydown', $event)"
  >
    <svg
      aria-hidden="true"
      class="size-4"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="1.5"
      viewBox="0 0 16 16"
    >
      <slot />
    </svg>
  </button>
</template>
