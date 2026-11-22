<!--
  StepButton: the small − / + button beside the meeting length.
  Ported from the StepButton helper in Kokonut UI's timezone-planner (https://kokonutui.com/docs/inputs/timezone-planner, MIT).
-->
<script setup lang="ts">
defineProps<{
  /** Accessible name of the button. */
  label: string
  /** Disables the button. */
  disabled: boolean
}>()

defineEmits<{
  /** Fired when the button is pressed. */
  click: []
}>()
</script>

<template>
  <button
    :aria-label="label"
    class="flex size-7 items-center justify-center rounded-lg text-sm text-zinc-500 transition-colors duration-150 ease-out hover:text-zinc-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-600 dark:focus-visible:ring-emerald-500/60 disabled:cursor-default disabled:text-zinc-300 dark:text-zinc-400 dark:disabled:text-zinc-600 dark:hover:text-white"
    :disabled="disabled"
    type="button"
    @click="$emit('click')"
  >
    <slot />
  </button>
</template>
