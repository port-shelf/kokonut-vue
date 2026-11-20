<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Text drawn on the cap. */
  label: string
  /** Whether the cap is sunk onto its base. */
  pressed: boolean
}>()
</script>

<template>
  <kbd
    :class="cn(
      'inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 font-medium font-sans text-[11px] leading-none',
      'border border-zinc-200 bg-white text-zinc-600',
      'dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-300',
      // The cap stands 2px above its base. Pressing sinks it onto the base:
      // a translate and a shorter shadow, never a scale.
      'shadow-[0_2px_0_0_var(--color-zinc-200)] dark:shadow-[0_2px_0_0_var(--color-zinc-950)]',
      'transition-[translate,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
      'group-active/command:translate-y-0.5 group-active/command:shadow-none group-active/command:duration-75',
      pressed && 'translate-y-0.5 shadow-none duration-75',
    )"
    :data-pressed="pressed || undefined"
  >
    {{ label }}
  </kbd>
</template>
