<!--
  AI Inline Citations: an answer with source chips beside each claim. One preview glides between chips and lights up the sentence it backs.
  Ported from Kokonut UI's ai-citations (https://kokonutui.com/docs/ai/ai-citations, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AnswerPart, CitationSource } from '.'
import type { Preview } from './usePreview'
import { ArrowUpRight, ChevronDown } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onUpdated, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_PARTS, DEMO_SOURCES } from './demo'
import Monogram from './Monogram.vue'
import { usePreview } from './usePreview'
import { CARD_GUESS, CARD_WIDTH, EASE_OUT, hostOf, LAST_WORD, NBSP, resolve, siteOf, siteTints } from './utils'

export interface AiCitationsProps {
  /** The answer, split where citations go. Demo content when omitted. */
  parts?: AnswerPart[]
  sources?: CitationSource[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiCitationsProps>(), {
  parts: () => DEMO_PARTS,
  sources: () => DEMO_SOURCES,
})

const rootRef = useTemplateRef<HTMLDivElement>('root')
const cardRef = useTemplateRef<HTMLDivElement>('card')
const { preview, warm, show, hide } = usePreview()
const hoveredSource = ref<string | null>(null)
const listOpen = ref(false)
const previewId = useId()
const listId = useId()

const byId = computed(() => new Map(props.sources.map(source => [source.id, source])))
const tints = computed(() => siteTints(props.sources))
// Sources numbered in the order the answer first cites them.
const order = computed(() => {
  const ids: string[] = []
  for (const part of props.parts) {
    for (const id of part.cite ?? []) {
      if (!ids.includes(id) && byId.value.has(id)) {
        ids.push(id)
      }
    }
  }
  return ids
})
const cited = computed(() => resolve(order.value, byId.value))

let cardHeight = CARD_GUESS
function place(index: number, chip: HTMLElement): Preview {
  // The card swaps its content one tick after our own update, so the height
  // saved on update can be a step behind: read the open card as it is now.
  if (cardRef.value) {
    cardHeight = cardRef.value.offsetHeight
  }
  const root = rootRef.value?.getBoundingClientRect()
  const rect = chip.getBoundingClientRect()
  const width = Math.min(CARD_WIDTH, root?.width ?? CARD_WIDTH)
  const left = rect.left - (root?.left ?? 0) + rect.width / 2 - width / 2
  const max = (root?.width ?? width) - width
  // A chip on the first line of a chat sits under its header: open below
  // rather than get clipped.
  const below = rect.top < cardHeight + 16
  return {
    part: index,
    x: Math.min(Math.max(0, left), Math.max(0, max)),
    y: below
      ? rect.bottom - (root?.top ?? 0) + 8
      : rect.top - (root?.top ?? 0) - 8,
    below,
  }
}

// Remember how tall the open preview is, to decide the next one's side.
onUpdated(() => {
  if (preview.value && cardRef.value) {
    cardHeight = cardRef.value.offsetHeight
  }
})

const activeSources = computed(() => {
  const active = preview.value ? props.parts[preview.value.part] : null
  return resolve(active?.cite, byId.value)
})

interface Row {
  index: number
  text: string
  sources: CitationSource[]
  head: string
  tail: string
}

// The last word rides with the chip, so a chip never starts a line on its own.
const rows = computed<Row[]>(() => props.parts.map((part, index) => {
  const tail = part.text.match(LAST_WORD)?.[0].trimEnd() ?? ''
  return {
    index,
    text: part.text,
    sources: resolve(part.cite, byId.value),
    head: part.text.slice(0, part.text.length - tail.length),
    tail,
  }
}))

function claimClass(row: Row): string {
  const isActive = preview.value?.part === row.index
  const isLinked = row.sources.some(source => source.id === hoveredSource.value)
  // The claim a chip supports lights up while it's previewed.
  return cn(
    'rounded-[3px] decoration-1 underline-offset-4 transition-[background-color,text-decoration-color] duration-150',
    isActive || isLinked
      ? 'bg-sky-100/80 underline decoration-sky-400/70 dark:bg-sky-400/15 dark:decoration-sky-400/50'
      : 'bg-transparent underline decoration-transparent',
  )
}

function chipClass(row: Row): string {
  const isActive = preview.value?.part === row.index
  const isLinked = row.sources.some(source => source.id === hoveredSource.value)
  return cn(
    'inline-flex h-5 translate-y-[-1px] items-center gap-1 rounded-full py-0 pr-1.5 pl-0.5 align-middle font-medium text-[11px] outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-sky-600',
    isActive || isLinked
      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-300 dark:hover:bg-white/15',
  )
}

function onChipEnter(event: PointerEvent, index: number): void {
  if (event.pointerType === 'mouse') {
    show(place(index, event.currentTarget as HTMLElement))
  }
}

function onChipLeave(event: PointerEvent): void {
  if (event.pointerType === 'mouse') {
    hide()
  }
}

function openFrom(event: Event, index: number): void {
  show(place(index, event.currentTarget as HTMLElement), true)
}

// Escape, or a press anywhere but a chip, closes a preview opened by
// keyboard or tap. iOS doesn't focus a tapped button, so blur alone would
// leave a tapped preview open.
watch(preview, (value, _old, onCleanup) => {
  if (!value) {
    return
  }
  function onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      hide(true)
    }
  }
  function onPointer(event: PointerEvent): void {
    if (!(event.target instanceof Element && event.target.closest('[data-citation-chip]'))) {
      hide(true)
    }
  }
  document.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', onPointer)
  onCleanup(() => {
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('pointerdown', onPointer)
  })
}, { flush: 'post' })
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div v-bind="$attrs" ref="root" :class="cn('relative w-full max-w-lg', props.class)">
      <p class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200">
        <template v-for="row in rows" :key="row.index">
          <span v-if="row.sources.length === 0">{{ row.text }}</span>
          <span v-else><span v-if="row.head" :class="claimClass(row)">{{ row.head }}</span><span class="whitespace-nowrap"><span v-if="row.tail" :class="claimClass(row)">{{ row.tail }}</span>{{ NBSP }}<button
            :aria-describedby="preview?.part === row.index ? previewId : undefined"
            :aria-label="`Sources: ${row.sources.map(siteOf).join(', ')}`"
            :class="chipClass(row)"
            data-citation-chip=""
            type="button"
            @blur="hide(true)"
            @click="openFrom($event, row.index)"
            @focus="openFrom($event, row.index)"
            @pointerenter="onChipEnter($event, row.index)"
            @pointerleave="onChipLeave($event)"
          ><Monogram
            class="size-4 rounded-full"
            :source="row.sources[0]"
            :tint="tints.get(siteOf(row.sources[0]))"
          />{{ siteOf(row.sources[0]) }}<span v-if="row.sources.length > 1" class="opacity-90">+{{ row.sources.length - 1 }}</span></button></span></span>
        </template>
      </p>

      <!-- One preview for every chip. It glides between chips once open,
          and fades in fresh after a pause. -->
      <AnimatePresence>
        <motion.div
          v-if="preview && activeSources.length > 0"
          :id="previewId"
          :animate="{
            opacity: 1,
            scale: 1,
            x: preview.x,
            y: preview.y,
          }"
          class="pointer-events-none absolute top-0 left-0 z-10"
          :exit="{
            opacity: 0,
            scale: 0.97,
            transition: { duration: 0.1, ease: EASE_OUT },
          }"
          :initial="{ opacity: 0, scale: 0.97, x: preview.x, y: preview.y }"
          role="tooltip"
          :style="{
            // This box's top edge is the side facing the chip: the
            // card's bottom when it hangs above, its top when below.
            // Either way it grows from there, toward the chip.
            transformOrigin: '50% 0%',
            width: `${Math.min(CARD_WIDTH, rootRef?.offsetWidth ?? CARD_WIDTH)}px`,
          }"
          :transition="{
            opacity: { duration: 0.14, ease: EASE_OUT },
            scale: { duration: 0.14, ease: EASE_OUT },
            x: warm ? { duration: 0.22, ease: EASE_OUT } : { duration: 0 },
            y: warm ? { duration: 0.22, ease: EASE_OUT } : { duration: 0 },
          }"
        >
          <div
            ref="card"
            :class="cn(
              'rounded-xl bg-white p-1 shadow-[0_8px_24px_-8px_rgb(0_0_0/0.2)] ring-1 ring-black/10 dark:bg-zinc-900 dark:ring-white/10',
              !preview.below && '-translate-y-full',
            )"
          >
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.div
                :key="preview.part"
                :animate="{ opacity: 1, filter: 'blur(0px)' }"
                :exit="{ opacity: 0, filter: 'blur(2px)' }"
                :initial="{ opacity: 0, filter: 'blur(2px)' }"
                :transition="{ duration: 0.16, ease: EASE_OUT }"
              >
                <div v-for="source in activeSources" :key="source.id" class="rounded-lg p-2.5">
                  <div class="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <Monogram :source="source" :tint="tints.get(siteOf(source))" />
                    <span class="truncate">{{ hostOf(source.url) }}</span>
                    <span class="ml-auto shrink-0 tabular-nums">
                      {{ order.indexOf(source.id) + 1 }}
                    </span>
                  </div>
                  <p class="mt-1.5 font-medium text-sm text-zinc-900 leading-snug dark:text-zinc-100">
                    {{ source.title }}
                  </p>
                  <p v-if="source.snippet" class="mt-1 line-clamp-3 text-xs text-zinc-500 leading-relaxed dark:text-zinc-400">
                    {{ source.snippet }}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>

      <div v-if="cited.length > 0" class="mt-4">
        <button
          :aria-controls="listId"
          :aria-expanded="listOpen"
          class="group/sources flex items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-xs text-zinc-600 outline-hidden transition-colors duration-150 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-sky-600 dark:text-zinc-300 dark:hover:bg-white/10"
          type="button"
          @click="listOpen = !listOpen"
        >
          <span class="flex -space-x-1">
            <Monogram
              v-for="source in cited.slice(0, 4)"
              :key="source.id"
              class="size-5 rounded-full ring-2 ring-white dark:ring-zinc-950"
              :source="source"
              :tint="tints.get(siteOf(source))"
            />
          </span>
          {{ cited.length }} sources
          <ChevronDown
            aria-hidden="true"
            :class="cn(
              'size-3.5 text-zinc-400 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
              listOpen && 'rotate-180',
            )"
          />
        </button>
        <AnimatePresence :initial="false">
          <motion.ol
            v-if="listOpen"
            :id="listId"
            :animate="{ height: 'auto', opacity: 1 }"
            class="overflow-hidden"
            :exit="{ height: 0, opacity: 0 }"
            :initial="{ height: 0, opacity: 0 }"
            :transition="{ duration: 0.22, ease: EASE_OUT }"
          >
            <li v-for="(source, index) in cited" :key="source.id" class="pt-1 first:pt-2">
              <a
                class="group/source flex items-center gap-2.5 rounded-lg px-2 py-1.5 outline-hidden transition-colors duration-150 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-sky-600 dark:hover:bg-white/5"
                :href="source.url"
                rel="noopener noreferrer"
                target="_blank"
                @blur="hoveredSource = null"
                @focus="hoveredSource = source.id"
                @pointerenter="hoveredSource = source.id"
                @pointerleave="hoveredSource = null"
              >
                <span class="w-3 shrink-0 text-right text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                  {{ index + 1 }}
                </span>
                <Monogram :source="source" :tint="tints.get(siteOf(source))" />
                <span class="min-w-0 flex-1 truncate text-sm text-zinc-800 dark:text-zinc-200">
                  {{ source.title }}
                </span>
                <span class="hidden shrink-0 text-xs text-zinc-600 sm:inline dark:text-zinc-400">
                  {{ hostOf(source.url) }}
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  class="size-3.5 shrink-0 text-zinc-300 transition-colors duration-150 group-hover/source:text-zinc-600 dark:text-zinc-600 dark:group-hover/source:text-zinc-300"
                />
              </a>
            </li>
          </motion.ol>
        </AnimatePresence>
      </div>
    </div>
  </MotionConfig>
</template>
