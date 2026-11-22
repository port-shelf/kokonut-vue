<!--
  Command Button: a button with its keyboard shortcut drawn as physical keycaps. Pressing the keys anywhere on the page sinks each cap and clicks the button when the combination matches.
  Ported from Kokonut UI's command-button (https://kokonutui.com/docs/buttons/command-button, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Modifier } from './shortcut'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Keycap from './Keycap.vue'
import {
  APPLE_PLATFORM,
  ARIA_KEYS,
  ariaKey,
  isKey,
  isModifierDown,
  isTyping,
  keyLabel,
  MAC_LABELS,
  matches,
  parseShortcut,
  PC_LABELS,
} from './shortcut'

export interface CommandButtonProps {
  /**
   * The shortcut, as `+`-joined parts: `mod` (⌘ on Mac, Ctrl elsewhere),
   * `ctrl`, `alt`, `shift` and one key, e.g. `"mod+k"`, `"shift+n"`, `"c"`.
   */
  shortcut?: string
  /**
   * Listen for the shortcut on the whole page. Shortcuts without `mod`,
   * `ctrl` or `alt` are ignored while typing in a field.
   */
  global?: boolean
  /** Disables the button; the shortcut does nothing either. */
  disabled?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<CommandButtonProps>(), {
  shortcut: 'mod+k',
  global: true,
})

defineSlots<{
  /** Button label. When no default slot is passed it shows "Search"; an empty default slot renders no label. */
  default?: () => unknown
}>()

const buttonRef = useTemplateRef<HTMLButtonElement>('button')
const isMac = ref(true)
const platformKnown = ref(false)
const held = shallowRef<{ modifiers: Modifier[], key: boolean }>({ modifiers: [], key: false })
const parsed = computed(() => parseShortcut(props.shortcut))

let cleanup: (() => void) | undefined

// The platform is unknown on the server, so the caps render invisible and
// fade in once it is read, instead of swapping ⌘ for Ctrl in view.
onMounted(() => {
  const platform
    = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform
      ?? navigator.platform
  isMac.value = APPLE_PLATFORM.test(platform)
  platformKnown.value = true
  setup()
})

watch([() => props.global, isMac], () => {
  if (platformKnown.value) {
    cleanup?.()
    setup()
  }
})

onBeforeUnmount(() => cleanup?.())

function setup() {
  const global = props.global
  const mac = isMac.value
  if (!global) {
    cleanup = undefined
    return
  }
  const sync = (event: KeyboardEvent, isDown: boolean) => {
    const { modifiers, key } = parsed.value
    const next = {
      modifiers: modifiers.filter(m => isModifierDown(m, event, mac)),
      key: isDown && isKey(event, key),
    }
    // Every key on the page lands here; only update when a cap moves.
    const current = held.value
    if (current.key !== next.key || current.modifiers.join() !== next.modifiers.join()) {
      held.value = next
    }
  }
  const handleKeyDown = (event: KeyboardEvent) => {
    const current = parsed.value
    const needsModifier = current.modifiers.some(m => m !== 'shift')
    if (!needsModifier && isTyping(event.target)) {
      return
    }
    sync(event, true)
    if (!event.repeat && matches(event, current, mac) && !buttonRef.value?.disabled) {
      event.preventDefault()
      buttonRef.value?.click()
    }
  }
  const handleKeyUp = (event: KeyboardEvent) => sync(event, false)
  const release = () => {
    if (held.value.key || held.value.modifiers.length > 0) {
      held.value = { modifiers: [], key: false }
    }
  }

  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('keyup', handleKeyUp)
  window.addEventListener('blur', release)
  cleanup = () => {
    window.removeEventListener('keydown', handleKeyDown)
    window.removeEventListener('keyup', handleKeyUp)
    window.removeEventListener('blur', release)
  }
}

const labels = computed(() => (isMac.value ? MAC_LABELS : PC_LABELS))
const keyshortcuts = computed(() => [
  ...parsed.value.modifiers.map(m => ARIA_KEYS[m][isMac.value ? 0 : 1]),
  ariaKey(parsed.value.key),
].join('+'))
</script>

<template>
  <button
    ref="button"
    :aria-keyshortcuts="keyshortcuts"
    :disabled="disabled"
    type="button"
    :class="cn(
      'group/command inline-flex h-10 cursor-pointer items-center gap-3 rounded-xl py-1 pr-2 pl-3.5 font-medium text-sm',
      'border border-zinc-200 bg-white text-zinc-700',
      'dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200',
      'transition-[background-color,border-color] duration-150 ease-out',
      'hover:border-zinc-300 hover:bg-zinc-50 dark:hover:border-white/15 dark:hover:bg-zinc-800/70',
      'active:bg-zinc-100 dark:active:bg-zinc-800',
      'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-950',
      'disabled:pointer-events-none disabled:opacity-50',
      props.class,
    )"
  >
    <slot v-if="$slots.default" />
    <template v-else>
      Search
    </template>
    <span
      aria-hidden="true"
      :class="cn(
        'flex items-center gap-1 pb-0.5 transition-opacity duration-150 ease-out',
        !platformKnown && 'opacity-0',
      )"
    >
      <Keycap
        v-for="modifier in parsed.modifiers"
        :key="modifier"
        :label="labels[modifier]"
        :pressed="held.modifiers.includes(modifier)"
      />
      <Keycap :label="keyLabel(parsed.key)" :pressed="held.key" />
    </span>
  </button>
</template>
