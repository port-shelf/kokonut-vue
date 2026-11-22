<!-- One tool: the button, the shared plate when active, and its flyout. -->
<script setup lang="ts">
import type { DockEdge, DockTool, Hint } from './dock'
import { AnimatePresence, motion } from 'motion-v'
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { FOCUS_RING, isVertical, LONG_PRESS } from './dock'
import Flyout from './Flyout.vue'

const props = defineProps<{
  /** The tool this slot draws. */
  tool: DockTool
  /** The active tool id. */
  current: string
  /** The sub-tool last picked from this tool's flyout. */
  choice?: string
  /** The edge the dock sits on. */
  edge: DockEdge
  /** Whether this button is the one in the tab order. */
  tabbable: boolean
  /** The layout id shared by every slot, so one plate slides between them. */
  plateId: string
  /** How the plate moves to this slot. */
  plateTransition: object
  /** How the slot moves when the dock turns. */
  reflow: object
  /** Whether motion is reduced. */
  reduced: boolean
  /** Whether this tool's flyout is open, and whether a key opened it. */
  flyout: { open: boolean, byKey: boolean }
  /** Shows and hides the tooltip. */
  hint: Hint
}>()

const emit = defineEmits<{
  /** Called with the picked tool id. */
  pick: [id: string]
  /** Called to open (`id`) or close (`null`) a flyout. */
  flyout: [id: string | null, byKey?: boolean]
}>()

const subs = computed(() => (props.tool.tools?.length ? props.tool.tools : undefined))
const shown = computed<DockTool>(() =>
  subs.value?.find(t => t.id === props.current)
  ?? subs.value?.find(t => t.id === props.choice)
  ?? subs.value?.[0]
  ?? props.tool,
)
const selected = computed(() => shown.value.id === props.current)
const vertical = computed(() => isVertical(props.edge))
const buttonRef = useTemplateRef<HTMLButtonElement>('button')
const press: {
  timer?: ReturnType<typeof setTimeout>
  x: number
  y: number
  fired: boolean
} = { x: 0, y: 0, fired: false }

onBeforeUnmount(() => clearTimeout(press.timer))

function cancelPress(): void {
  clearTimeout(press.timer)
}

// A long press on a tool with sub-tools opens its flyout.
function onPointerDown(e: PointerEvent): void {
  props.hint.hide()
  if (!subs.value || e.button !== 0)
    return
  press.fired = false
  press.x = e.clientX
  press.y = e.clientY
  clearTimeout(press.timer)
  press.timer = setTimeout(() => {
    press.fired = true
    emit('flyout', props.tool.id)
  }, LONG_PRESS)
}

function onPointerMove(e: PointerEvent): void {
  if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6)
    cancelPress()
}

function onClick(): void {
  if (press.fired) {
    press.fired = false
    return
  }
  emit('pick', shown.value.id)
}

// The arrow across the dock opens the flyout; arrows along it rove.
function onKeyDown(e: KeyboardEvent): void {
  const across = vertical.value
    ? e.key === 'ArrowLeft' || e.key === 'ArrowRight'
    : e.key === 'ArrowUp' || e.key === 'ArrowDown'
  if (subs.value && across) {
    e.preventDefault()
    emit('flyout', props.tool.id, true)
  }
}

function close(returnFocus: boolean): void {
  emit('flyout', null)
  if (returnFocus)
    buttonRef.value?.focus()
}

function onPick(id: string): void {
  emit('pick', id)
  close(props.flyout.byKey)
}

function onFocus(e: FocusEvent): void {
  const el = e.currentTarget as HTMLElement
  if (el.matches(':focus-visible'))
    props.hint.show(el, shown.value.label, shown.value.shortcut)
}

function onContextMenu(e: Event): void {
  if (subs.value)
    e.preventDefault()
}
</script>

<template>
  <motion.div
    class="relative size-9 shrink-0"
    :data-slot="tool.id"
    layout
    :layout-dependency="vertical"
    :transition="reflow"
  >
    <motion.span
      v-if="selected"
      aria-hidden="true"
      class="absolute inset-0 bg-zinc-900 dark:bg-zinc-100"
      :layout-dependency="vertical"
      :layout-id="plateId"
      :style="{ borderRadius: 10 }"
      :transition="plateTransition"
    />
    <button
      ref="button"
      :aria-keyshortcuts="shown.shortcut"
      :aria-label="shown.label"
      :aria-pressed="selected"
      :class="cn(
        'relative flex size-9 items-center justify-center rounded-[10px]',
        'transition-colors duration-150 ease-out',
        FOCUS_RING,
        selected
          ? 'text-white dark:text-zinc-900'
          : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50',
      )"
      data-dock-item
      :tabindex="tabbable ? 0 : -1"
      type="button"
      @blur="hint.hide()"
      @click="onClick"
      @contextmenu="onContextMenu"
      @focus="onFocus"
      @keydown="onKeyDown"
      @pointercancel="cancelPress"
      @pointerdown="onPointerDown"
      @pointerenter="hint.show($event.currentTarget as HTMLElement, shown.label, shown.shortcut)"
      @pointerleave="cancelPress(); hint.hide()"
      @pointermove="onPointerMove"
      @pointerup="cancelPress"
    >
      <component :is="shown.icon" aria-hidden="true" class="size-[18px]" :stroke-width="1.75" />
    </button>
    <button
      v-if="subs"
      :aria-expanded="flyout.open"
      aria-haspopup="menu"
      :aria-label="`More ${tool.label.toLowerCase()}`"
      :class="cn(
        'absolute right-[5px] bottom-[5px] flex size-2.5 items-end justify-end',
        'before:absolute before:-inset-1.5 before:content-[\'\']',
        'transition-colors duration-150',
        selected
          ? 'text-white/70 hover:text-white dark:text-zinc-900/60 dark:hover:text-zinc-900'
          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50',
      )"
      tabindex="-1"
      type="button"
      @click="emit('flyout', flyout.open ? null : tool.id)"
      @pointerdown="hint.hide()"
    >
      <svg aria-hidden="true" class="size-[5px]" viewBox="0 0 5 5">
        <path d="M5 0V5H0Z" fill="currentColor" />
      </svg>
    </button>
    <AnimatePresence>
      <Flyout
        v-if="subs && flyout.open"
        key="flyout"
        :current="current"
        :edge="edge"
        :focus-on-open="flyout.byKey"
        :reduced="reduced"
        :tool="tool"
        @close="close"
        @pick="onPick"
      />
    </AnimatePresence>
  </motion.div>
</template>
