<script setup lang="ts">
import { Check, ChevronDown } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/registry/kokonut-vue/ui/dropdown-menu'
import { EASE_OUT, EASE_OUT_CSS, ghostButton, menuPanel } from './utils'

defineProps<{
  models: string[]
  selected: string
}>()

const emit = defineEmits<{
  select: [model: string]
  closeAutoFocus: [event: Event]
}>()
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        :aria-label="`Model: ${selected}. Change`"
        :class="cn(ghostButton, 'group gap-1 pr-2')"
        type="button"
      >
        <!-- Only the name swaps; the chevron stays put. -->
        <span class="relative inline-grid">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              :key="selected"
              :animate="{ opacity: 1, filter: 'blur(0px)' }"
              class="col-start-1 row-start-1 whitespace-nowrap"
              :exit="{ opacity: 0, filter: 'blur(2px)' }"
              :initial="{ opacity: 0, filter: 'blur(2px)' }"
              :transition="{ duration: 0.15, ease: EASE_OUT }"
            >
              <!-- Phones get the family name only, to leave room for the chip. -->
              <span class="sm:hidden">{{ selected.split(' ')[0] }}</span>
              <span class="hidden sm:inline">{{ selected }}</span>
            </motion.span>
          </AnimatePresence>
        </span>
        <ChevronDown
          aria-hidden="true"
          :class="cn(
            'size-3.5 opacity-60 transition-transform duration-200 group-data-[state=open]:rotate-180',
            EASE_OUT_CSS,
          )"
        />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      :class="cn(menuPanel, 'w-44')"
      side="bottom"
      :side-offset="8"
      @close-auto-focus="emit('closeAutoFocus', $event)"
    >
      <DropdownMenuItem
        v-for="model in models"
        :key="model"
        :class="cn(
          'flex h-8 items-center gap-2 rounded-lg px-2 text-xs',
          model === selected
            ? 'text-black dark:text-white'
            : 'text-black/55 dark:text-white/55',
        )"
        @select="emit('select', model)"
      >
        <span class="flex-1">{{ model }}</span>
        <Check
          v-if="model === selected"
          aria-hidden="true"
          class="size-3.5"
          :stroke-width="2.25"
        />
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
