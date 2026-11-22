<!--
  CheckRow: one check in the list, with its glyph, name, status and the reason it failed.
  Ported from the CheckRow helper in Kokonut UI's inline-alert (https://kokonutui.com/docs/feedback/inline-alert, MIT).
-->
<script setup lang="ts">
import type { AlertCheck } from '.'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import CheckGlyph from './CheckGlyph.vue'
import { EASE_OUT } from './defaults'

const props = defineProps<{
  /** The check to draw. */
  check: AlertCheck
  /** Whether it is being re-run right now. */
  running: boolean
}>()

const status = computed(() => {
  if (props.running)
    return 'Running'
  return props.check.ok ? 'Passed' : 'Failed'
})
</script>

<template>
  <li class="flex items-start gap-2.5 pt-2.5 first:pt-3">
    <span class="relative mt-0.5 flex size-4 shrink-0 items-center justify-center">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="status"
          :animate="{ opacity: 1, scale: 1, filter: 'blur(0px)' }"
          class="flex"
          :exit="{ opacity: 0, scale: 0.8, filter: 'blur(2px)' }"
          :initial="{ opacity: 0, scale: 0.8, filter: 'blur(2px)' }"
          :transition="{ duration: 0.18, ease: EASE_OUT }"
        >
          <CheckGlyph :status="status" />
        </motion.span>
      </AnimatePresence>
    </span>
    <span class="min-w-0 flex-1 text-[13px]">
      <span class="flex items-center justify-between gap-2">
        <span class="font-medium">{{ check.name }}</span>
        <span class="relative text-[12px] text-zinc-600 dark:text-zinc-400">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              :key="status"
              :animate="{ opacity: 1, y: 0 }"
              class="block"
              :exit="{ opacity: 0, y: -4 }"
              :initial="{ opacity: 0, y: 4 }"
              :transition="{ duration: 0.18, ease: EASE_OUT }"
            >
              {{ status }}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
      <AnimatePresence :initial="false">
        <motion.span
          v-if="check.detail"
          :animate="{ height: 'auto', opacity: 1 }"
          class="block overflow-hidden"
          :exit="{
            height: 0,
            opacity: 0,
            transition: {
              height: { duration: 0.25, ease: EASE_OUT },
              opacity: { duration: 0.12 },
            },
          }"
          :initial="{ height: 0, opacity: 0 }"
        >
          <span
            :class="cn(
              'block font-mono text-[11.5px] text-zinc-600 transition-opacity duration-200 dark:text-zinc-400',
              running && 'opacity-85 dark:opacity-80',
            )"
          >
            {{ check.detail }}
          </span>
        </motion.span>
      </AnimatePresence>
    </span>
  </li>
</template>
