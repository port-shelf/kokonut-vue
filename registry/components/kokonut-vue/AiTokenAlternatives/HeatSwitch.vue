<!--
  The Confidence switch that colors each word by how unsure the model was.
  Ported from the HeatSwitch helper in Kokonut UI's ai-token-alternatives (https://kokonutui.com/docs/ai/ai-token-alternatives, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  on: boolean
}>()

const emit = defineEmits<{
  toggle: []
}>()
</script>

<template>
  <button
    :aria-checked="on"
    class="group flex items-center gap-2 rounded-md py-1 text-[12px] text-zinc-600 outline-hidden focus-visible:ring-2 focus-visible:ring-orange-700 dark:focus-visible:ring-orange-400 dark:text-zinc-300"
    role="switch"
    type="button"
    @click="emit('toggle')"
  >
    <span
      :class="cn(
        'relative h-4 w-7 rounded-full transition-colors duration-200',
        on
          ? 'bg-orange-600 dark:bg-orange-500'
          : 'bg-zinc-500',
      )"
    >
      <span
        :class="cn(
          'absolute top-0.5 left-0.5 size-3 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
          on && 'translate-x-3',
        )"
      />
    </span>
    Confidence
  </button>
</template>
