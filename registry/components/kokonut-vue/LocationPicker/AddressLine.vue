<!-- The address under the map, which swaps as the pickup is found. Ported from the AddressLine function in Kokonut UI's location-picker. -->
<script setup lang="ts">
import { Footprints } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './town'

export type Status = 'moving' | 'locating' | 'ready'

const props = defineProps<{
  /** Where the pickup is in its lifecycle. */
  status: Status
  /** The street address of the pickup. */
  address: string
  /** Minutes it takes to walk to the pickup. */
  minutes: number
  /** Skip the fade and slide. */
  reduceMotion: boolean
}>()

const line = computed(() => {
  if (props.status === 'moving') {
    return 'Move the map to set your pickup'
  }
  if (props.status === 'locating') {
    return 'Finding the curb…'
  }
  return props.address
})
</script>

<template>
  <div
    aria-live="polite"
    class="relative h-10 min-w-0 flex-1 overflow-hidden"
  >
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.div
        :key="line"
        :animate="{ opacity: 1, y: 0 }"
        class="absolute inset-0 flex flex-col justify-center leading-tight"
        :exit="{ opacity: 0, y: -8 }"
        :initial="{ opacity: 0, y: 8 }"
        :transition="{ duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT }"
      >
        <p
          :class="cn(
            'truncate text-sm',
            status === 'ready'
              ? 'font-medium text-zinc-900 dark:text-zinc-100'
              : 'text-zinc-500 dark:text-zinc-400',
          )"
        >
          {{ line }}
        </p>
        <p
          v-if="status === 'ready'"
          class="flex items-center gap-1 text-xs text-zinc-500 tabular-nums dark:text-zinc-400"
        >
          <Footprints aria-hidden="true" class="size-3" />
          {{ minutes < 1 ? 'Right where you are' : `${minutes} min walk` }}
        </p>
      </motion.div>
    </AnimatePresence>
  </div>
</template>
