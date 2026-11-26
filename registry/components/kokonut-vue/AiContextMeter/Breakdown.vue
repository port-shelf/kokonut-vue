<script setup lang="ts">
import type { ContextSegment } from '.'
import { computed, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Tweened from './Tweened.vue'
import { useTweened } from './useTweened'
import { formatTokens, FREE_DITHER, FREE_SWATCH, LIMIT_DITHER, percent } from './utils'

const props = defineProps<{
  segments: ContextSegment[]
  limit: number
  compactAt: number
  colors: string[]
  onCompact?: () => void
}>()

const active = ref<string | null>(null)
const used = computed(() => props.segments.reduce((sum, segment) => sum + segment.tokens, 0))
const free = computed(() => Math.max(0, props.limit - used.value))
const shownUsed = useTweened(() => used.value)
</script>

<template>
  <div class="w-72 p-3">
    <div class="mb-2.5 flex items-baseline justify-between">
      <p class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
        Context
      </p>
      <p class="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {{ formatTokens(shownUsed) }} of {{ formatTokens(limit) }}
      </p>
    </div>

    <!-- One bar for the whole window, a segment per source. The tick marks
         where the conversation compacts. -->
    <div class="relative" @pointerleave="active = null">
      <!-- Free space and the zone past the compact line are dithered, so
           the solid segments read as what is actually used. -->
      <span
        aria-hidden="true"
        class="absolute inset-y-0 left-0 rounded-l-full bg-zinc-400 dark:bg-zinc-500"
        :style="{ ...FREE_DITHER, width: `${compactAt * 100}%` }"
      />
      <span
        aria-hidden="true"
        class="absolute inset-y-0 right-0 rounded-r-full bg-red-400 dark:bg-red-400"
        :style="{ ...LIMIT_DITHER, width: `${(1 - compactAt) * 100}%` }"
      />
      <div class="relative flex h-2 overflow-hidden rounded-full">
        <span
          v-for="(segment, index) in segments"
          :key="segment.id"
          :class="cn(
            'h-full transition-[width,opacity] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
            index > 0 && segment.tokens > 0 && 'ml-px',
            colors[index],
            active && active !== segment.id && 'opacity-30',
          )"
          :style="{ width: `${(segment.tokens / limit) * 100}%` }"
          @pointerenter="active = segment.id"
        />
      </div>
      <span
        aria-hidden="true"
        class="absolute -top-1 -bottom-1 w-px bg-zinc-400 dark:bg-zinc-500"
        :style="{ left: `${compactAt * 100}%` }"
      />
    </div>
    <p class="mt-1.5 text-right text-[11px] text-zinc-500 dark:text-zinc-400">
      {{ `Compacts at ${Math.round(compactAt * 100)}%` }}
    </p>

    <ul class="mt-2 space-y-0.5">
      <template v-for="(segment, index) in segments" :key="segment.id">
        <li
          v-if="segment.tokens > 0"
          :class="cn(
            'flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs transition-colors duration-150',
            active === segment.id && 'bg-zinc-100 dark:bg-white/5',
          )"
          @pointerenter="active = segment.id"
          @pointerleave="active = null"
        >
          <span :class="cn('size-2 rounded-[3px]', colors[index])" />
          <span class="text-zinc-700 dark:text-zinc-300">
            {{ segment.label }}
          </span>
          <span class="ml-auto text-zinc-600 tabular-nums dark:text-zinc-400">
            <Tweened :format="formatTokens" :value="segment.tokens" />
          </span>
          <span class="w-9 text-right text-zinc-600 tabular-nums dark:text-zinc-400">
            <Tweened :format="percent" :value="(segment.tokens / limit) * 100" />
          </span>
        </li>
      </template>
      <li class="flex items-center gap-2 px-1.5 py-1 text-xs">
        <span
          class="size-2 bg-zinc-400 dark:bg-zinc-500"
          :style="FREE_SWATCH"
        />
        <span class="text-zinc-500 dark:text-zinc-400">Free</span>
        <span class="ml-auto text-zinc-500 tabular-nums dark:text-zinc-400">
          <Tweened :format="formatTokens" :value="free" />
        </span>
        <span class="w-9 text-right text-zinc-500 tabular-nums dark:text-zinc-400">
          <Tweened :format="percent" :value="(free / limit) * 100" />
        </span>
      </li>
    </ul>

    <div v-if="onCompact" class="mt-3 flex items-center justify-between border-zinc-100 border-t pt-3 dark:border-white/10">
      <p class="text-xs text-zinc-500 dark:text-zinc-400">
        Summarize older turns
      </p>
      <button
        class="h-7 rounded-full bg-zinc-900 px-3 font-medium text-white text-xs shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400/60 active:bg-zinc-700 disabled:bg-zinc-200 disabled:text-zinc-400 dark:bg-white dark:text-zinc-900 dark:disabled:bg-white/10 dark:disabled:text-zinc-500 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
        :disabled="used / limit < 0.4"
        type="button"
        @click="onCompact"
      >
        Compact now
      </button>
    </div>
  </div>
</template>
