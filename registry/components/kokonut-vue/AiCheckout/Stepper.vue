<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import Rolling from './Rolling.vue'

const props = defineProps<{
  /** The current quantity. */
  value: number
  /** Most it can go up to. */
  max: number
  /** Turns both buttons off. */
  disabled: boolean
}>()

const emit = defineEmits<{
  /** The user picked a new quantity. */
  change: [quantity: number]
}>()

const button
  = 'flex size-7 items-center justify-center rounded-full text-zinc-600 outline-hidden transition-colors duration-100 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 disabled:pointer-events-none disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white active:bg-zinc-200 dark:active:bg-white/[0.13]'
</script>

<template>
  <div class="flex items-center rounded-full p-0.5 ring-1 ring-black/[0.08] dark:ring-white/10">
    <button
      aria-label="One fewer"
      :class="button"
      :disabled="props.disabled || props.value <= 1"
      type="button"
      @click="emit('change', props.value - 1)"
    >
      <Minus class="size-3.5" />
    </button>
    <Rolling
      class="w-5 justify-center font-medium text-[13px] text-zinc-900 dark:text-zinc-100"
      :value="String(props.value)"
    />
    <button
      aria-label="One more"
      :class="button"
      :disabled="props.disabled || props.value >= props.max"
      type="button"
      @click="emit('change', props.value + 1)"
    >
      <Plus class="size-3.5" />
    </button>
  </div>
</template>
