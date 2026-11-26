<!--
  The On / Off switch in the memory header.
  Ported from the Switch helper in Kokonut UI's ai-memory (https://kokonutui.com/docs/ai/ai-memory, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Whether memory is on. */
  on: boolean
}>()

const emit = defineEmits<{
  /** Called when the switch is pressed. */
  toggle: []
}>()
</script>

<template>
  <button
    :aria-checked="on"
    aria-label="Use memory"
    class="ml-auto flex items-center gap-2 rounded-md py-1 text-[12px] text-zinc-500 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-400 dark:focus-visible:ring-zinc-400"
    role="switch"
    type="button"
    @click="emit('toggle')"
  >
    {{ on ? 'On' : 'Off' }}
    <span
      :class="cn(
        'relative h-4 w-7 rounded-full transition-colors duration-200',
        on
          ? 'bg-emerald-500 dark:bg-emerald-500'
          : 'bg-zinc-300 dark:bg-zinc-600',
      )"
    >
      <span
        :class="cn(
          'absolute top-0.5 left-0.5 size-3 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
          on && 'translate-x-3',
        )"
      />
    </span>
  </button>
</template>
