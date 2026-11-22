<!-- The theme radios: Light, Dark and System, with a plate that slides to the chosen one. -->
<script setup lang="ts">
import type { AccountTheme } from './profile'
import { motion } from 'motion-v'
import { INDICATOR_SPRING, INSTANT, THEMES } from './profile'

defineProps<{
  /** Prefix of the plate's layout id. */
  uid: string
  /** The chosen theme. */
  theme: AccountTheme
  /** Whether motion is reduced. */
  reduced: boolean
}>()

const emit = defineEmits<{
  /** Called with the theme that was picked. */
  change: [theme: AccountTheme]
}>()
</script>

<template>
  <fieldset
    aria-label="Theme"
    class="m-0 flex min-w-0 items-center justify-between border-0 py-1 pr-1 pl-2.5"
  >
    <span class="text-sm text-zinc-500 dark:text-zinc-400">Theme</span>
    <span class="flex rounded-[10px] bg-zinc-100 p-0.5 dark:bg-zinc-800">
      <button
        v-for="entry in THEMES"
        :key="entry.id"
        :aria-checked="entry.id === theme"
        :aria-label="entry.label"
        class="relative grid h-7 w-9 place-items-center rounded-lg text-zinc-500 outline-none transition-colors duration-150 hover:text-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-400 aria-checked:text-zinc-900 dark:text-zinc-400 dark:aria-checked:text-zinc-50 dark:hover:text-zinc-200"
        data-menu-item=""
        data-row="theme"
        role="menuitemradio"
        tabindex="-1"
        type="button"
        @click="emit('change', entry.id)"
      >
        <motion.span
          v-if="entry.id === theme"
          class="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgb(0_0_0/0.08)] dark:bg-zinc-700"
          :layout-id="`${uid}-theme`"
          :transition="reduced ? INSTANT : INDICATOR_SPRING"
        />
        <component :is="entry.Icon" class="relative size-3.5" />
      </button>
    </span>
  </fieldset>
</template>
