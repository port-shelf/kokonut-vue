<!--
  The "You see / Model sees" switch in the header.
  Ported from the ViewSwitch helper in Kokonut UI's ai-redact (https://kokonutui.com/docs/ai/ai-redact, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'
import { useId } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

defineProps<{
  /** Whether the masked view, as the model sees it, is on. */
  model: boolean
}>()

const emit = defineEmits<{
  change: [model: boolean]
}>()

const id = useId()
const OPTIONS = [
  { value: false, label: 'You see' },
  { value: true, label: 'Model sees' },
]
</script>

<template>
  <div class="flex h-7 items-center rounded-full bg-zinc-100 p-0.5 text-[12px] dark:bg-zinc-800">
    <button
      v-for="option in OPTIONS"
      :key="option.label"
      :aria-pressed="model === option.value"
      :class="cn(
        'relative h-6 rounded-full px-2.5 outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
        model === option.value
          ? 'text-zinc-900 dark:text-zinc-100'
          : 'text-zinc-600 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
      )"
      type="button"
      @click="emit('change', option.value)"
    >
      <motion.span
        v-if="model === option.value"
        class="absolute inset-0 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_0.5px_rgb(0_0_0/0.06)] dark:bg-zinc-700"
        :layout-id="`${id}-view`"
        :transition="{ duration: 0.22, ease: EASE_OUT }"
      />
      <span class="relative">{{ option.label }}</span>
    </button>
  </div>
</template>
