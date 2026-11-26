<script setup lang="ts">
import type { SearchTool } from '.'
import { Check, ChevronDown, Settings2, X } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/registry/kokonut-vue/ui/dropdown-menu'
import RunsLeft from './RunsLeft.vue'
import { useContentWidth } from './useContentWidth'
import { EASE_OUT, EASE_OUT_CSS, menuPanel } from './utils'

/**
 * Tools trigger and picked tool in one pill: picking a tool morphs the
 * pill into it (icon, name, tint and an x) instead of adding a second chip.
 */
const props = defineProps<{
  tools: SearchTool[]
  tool: SearchTool | null
  remaining: Record<string, number>
  open: boolean
}>()

const emit = defineEmits<{
  openChange: [open: boolean]
  select: [id: string | null]
  closeAutoFocus: [event: Event]
}>()

const inner = useTemplateRef<HTMLSpanElement>('inner')
const width = useContentWidth(() => inner.value)

const icon = computed(() => props.tool?.icon ?? Settings2)
const label = computed(() => props.tool?.label ?? 'Tools')

// Number keys pick a tool while the menu is open.
function onMenuKeyDown(event: KeyboardEvent): void {
  const index = Number(event.key) - 1
  const picked = props.tools[index]
  if (!(Number.isInteger(index) && picked))
    return
  const left = props.remaining[picked.id]
  if (left !== undefined && left <= 0)
    return
  event.preventDefault()
  emit('select', picked.id === props.tool?.id ? null : picked.id)
  emit('openChange', false)
}
</script>

<template>
  <motion.div
    :animate="{ width }"
    class="h-8 min-w-0 shrink-0 overflow-hidden rounded-full"
    :style="{ '--tool': tool?.color ?? 'currentColor' }"
    :transition="{ duration: 0.25, ease: EASE_OUT }"
  >
    <span ref="inner" class="flex h-full w-max items-center">
      <DropdownMenu :modal="false" :open="open" @update:open="emit('openChange', $event)">
        <DropdownMenuTrigger as-child>
          <button
            :aria-label="tool ? `Tool: ${tool.label}. Change` : 'Tools'"
            :class="cn(
              // A plain ghost control, like the model picker: no outline,
              // just the tool's coloured icon and its name.
              'group flex h-8 items-center gap-1.5 rounded-full pr-2 pl-2.5 text-xs outline-hidden',
              'transition-[background-color,color] duration-150',
              EASE_OUT_CSS,
              'focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/40',
              'hover:bg-black/5 hover:text-black data-[state=open]:bg-black/5 data-[state=open]:text-black dark:data-[state=open]:bg-white/10 dark:data-[state=open]:text-white dark:hover:bg-white/10 dark:hover:text-white',
              tool
                ? 'font-medium text-black/80 dark:text-white/85'
                : 'text-black/70 dark:text-white/70',
            )"
            type="button"
          >
            <span class="relative inline-grid size-4 shrink-0 place-items-center">
              <AnimatePresence :initial="false" mode="popLayout">
                <motion.span
                  :key="tool?.id ?? 'tools'"
                  :animate="{ opacity: 1, filter: 'blur(0px)', rotate: 0 }"
                  class="col-start-1 row-start-1 text-(--tool)"
                  :exit="{ opacity: 0, filter: 'blur(2px)', rotate: 30 }"
                  :initial="{ opacity: 0, filter: 'blur(2px)', rotate: -30 }"
                  :transition="{ duration: 0.18, ease: EASE_OUT }"
                >
                  <component :is="icon" aria-hidden="true" class="size-4" />
                </motion.span>
              </AnimatePresence>
            </span>
            <span class="relative inline-grid">
              <AnimatePresence :initial="false" mode="popLayout">
                <motion.span
                  :key="label"
                  :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
                  class="col-start-1 row-start-1 max-w-[4rem] truncate whitespace-nowrap sm:max-w-none"
                  :exit="{ opacity: 0, filter: 'blur(2px)', y: -4 }"
                  :initial="{ opacity: 0, filter: 'blur(2px)', y: 4 }"
                  :transition="{ duration: 0.18, ease: EASE_OUT }"
                >
                  {{ label }}
                </motion.span>
              </AnimatePresence>
            </span>
            <ChevronDown
              aria-hidden="true"
              :class="cn(
                'size-3 shrink-0 opacity-50 transition-transform duration-200 group-data-[state=open]:rotate-180',
                EASE_OUT_CSS,
              )"
            />
          </button>
        </DropdownMenuTrigger>
        <!--
          Below the box by default; the menu flips up when there is no
          room, so it also works with the composer at the bottom of a chat.
        -->
        <DropdownMenuContent
          align="start"
          :class="cn(menuPanel, 'w-72')"
          side="bottom"
          :side-offset="8"
          @close-auto-focus="emit('closeAutoFocus', $event)"
          @keydown="onMenuKeyDown"
        >
          <div class="flex items-center justify-between px-2 pt-1.5 pb-1 text-[11px] text-black/60 dark:text-white/60">
            <span>Tools</span>
            <span>Press 1–{{ tools.length }}</span>
          </div>
          <DropdownMenuCheckboxItem
            v-for="(item, i) in tools"
            :key="item.id"
            :class="cn(
              'group/item flex items-center gap-2.5 rounded-lg px-2 py-1.5 [&>span:first-child]:hidden',
              'focus:bg-black/[0.04] dark:focus:bg-white/[0.06]',
            )"
            :disabled="remaining[item.id] !== undefined && remaining[item.id] <= 0"
            :model-value="item.id === tool?.id"
            :style="{ '--tool': item.color ?? 'currentColor' }"
            @update:model-value="emit('select', $event ? item.id : null)"
          >
            <!-- Picking the active tool again clears it, like the pill's x. -->
            <span class="flex size-4 shrink-0 items-center justify-center text-(--tool)">
              <component :is="item.icon" aria-hidden="true" class="size-3.5" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-2">
                <span
                  :class="cn(
                    'truncate text-xs',
                    item.id === tool?.id
                      ? 'text-black dark:text-white'
                      : 'text-black/75 dark:text-white/75',
                  )"
                >
                  {{ item.label }}
                </span>
                <RunsLeft
                  v-if="remaining[item.id] !== undefined && item.limit !== undefined"
                  :left="remaining[item.id]"
                  :limit="item.limit"
                />
              </span>
              <span v-if="item.hint" class="block truncate text-[11px] text-black/60 dark:text-white/60">
                {{ remaining[item.id] !== undefined && remaining[item.id] <= 0 ? 'None left today' : item.hint }}
              </span>
            </span>
            <Check
              v-if="item.id === tool?.id"
              aria-hidden="true"
              class="size-3.5 shrink-0 text-black dark:text-white"
              :stroke-width="2.25"
            />
            <kbd v-else class="w-3.5 shrink-0 text-center font-sans text-[11px] text-black/60 tabular-nums dark:text-white/60">
              {{ i + 1 }}
            </kbd>
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.button
          v-if="tool"
          key="remove"
          :animate="{ opacity: 1, filter: 'blur(0px)' }"
          :aria-label="`Remove ${tool.label}`"
          :class="cn(
            'flex size-6 shrink-0 items-center justify-center rounded-full text-black/50 outline-hidden dark:text-white/45',
            'transition-[background-color,color] duration-150',
            EASE_OUT_CSS,
            'hover:bg-black/[0.06] hover:text-black dark:hover:bg-white/10 dark:hover:text-white',
            'focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/40',
          )"
          :exit="{
            opacity: 0,
            filter: 'blur(2px)',
            transition: { duration: 0.1 },
          }"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
          :transition="{ duration: 0.18, ease: EASE_OUT }"
          type="button"
          @click="emit('select', null)"
        >
          <X aria-hidden="true" class="size-3.5" />
        </motion.button>
      </AnimatePresence>
    </span>
  </motion.div>
</template>
