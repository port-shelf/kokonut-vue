<!--
  AI Autocomplete: a text box that offers how your sentence could end, in grey after the caret. Tab takes all of it, the right arrow takes one word, Esc waves it off.
  Ported from Kokonut UI's ai-autocomplete (https://kokonutui.com/docs/ai/ai-autocomplete, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AcceptBar from './AcceptBar.vue'
import { demoSuggest, nextWord } from './defaults'
import { Mirror } from './Mirror'

export interface AiAutocompleteProps {
  /** The text, for controlled use (`v-model:value`). */
  value?: string
  /** The text the box starts with, for uncontrolled use. */
  defaultValue?: string
  /**
   * Returns how the text could go on, or null for no suggestion. Called once
   * typing pauses, only while the caret is at the end. Demo completer when
   * omitted.
   */
  suggest?: (text: string) => string | null | Promise<string | null>
  /** How long typing has to pause before asking for a suggestion, in ms. */
  delay?: number
  placeholder?: string
  /** Accessible name for the text box. */
  label?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AiAutocompleteProps>(), {
  value: undefined,
  defaultValue: '',
  suggest: demoSuggest,
  delay: 400,
  placeholder: 'Start writing…',
  label: 'Message',
})

const emit = defineEmits<{
  /** Called with the new text whenever it changes. */
  'valueChange': [value: string]
  /** Same value as `valueChange`, for `v-model:value`. */
  'update:value': [value: string]
}>()

const ownValue = ref(props.defaultValue)
const value = computed(() => props.value ?? ownValue.value)
const ghost = ref('')
// Bumped for each new suggestion so its words fade in once, not on every
// keystroke that types through them.
const batch = ref(0)
const atEnd = ref(true)
// Announced once per suggestion, not again as typing eats into it.
const spoken = ref('')
const areaEl = useTemplateRef<HTMLTextAreaElement>('area')
let request = 0
let timer: ReturnType<typeof setTimeout> | undefined

// The last value this component produced, to tell a parent's change apart.
let lastSet = value.value
function setValue(next: string): void {
  lastSet = next
  ownValue.value = next
  emit('valueChange', next)
  emit('update:value', next)
}

function ask(text: string): void {
  if (timer) {
    clearTimeout(timer)
  }
  const id = ++request
  timer = setTimeout(async () => {
    if (!text.trim()) {
      return
    }
    let result: string | null
    try {
      result = await props.suggest(text)
    }
    catch {
      // A failed suggestion just means no suggestion.
      return
    }
    // A reply to text that has since changed is thrown away.
    if (id === request && result) {
      ghost.value = result
      batch.value += 1
      spoken.value = `Suggestion: ${result}. Press Tab to accept.`
    }
  }, props.delay)
}

onBeforeUnmount(() => {
  if (timer) {
    clearTimeout(timer)
  }
})

// A parent that clears or replaces the text (after sending, say) drops the
// suggestion for the old text instead of showing it after the new one.
watch(value, (next) => {
  if (next !== lastSet) {
    lastSet = next
    request++
    ghost.value = ''
  }
}, { flush: 'post' })

// The first suggestion for the starting text, once it's on screen.
onMounted(() => ask(value.value))

function caretAtEnd(): boolean {
  const area = areaEl.value
  return !!area
    && area.selectionStart === area.selectionEnd
    && area.selectionEnd === area.value.length
}

function onInput(event: Event): void {
  const area = event.target as HTMLTextAreaElement
  const next = area.value
  const current = value.value
  const added = next.startsWith(current) ? next.slice(current.length) : null
  setValue(next)
  const end = caretAtEnd()
  atEnd.value = end
  // A controlled parent that refuses the change gets the old text back, as
  // React does; Vue only rewrites the DOM when the bound value changed.
  nextTick(() => {
    if (area.value !== value.value) {
      area.value = value.value
    }
  })
  // Typing what the suggestion says eats into it rather than replacing it.
  if (end && added && ghost.value.startsWith(added)) {
    const rest = ghost.value.slice(added.length)
    ghost.value = rest
    if (!rest) {
      ask(next)
    }
    return
  }
  request++
  ghost.value = ''
  if (end) {
    ask(next)
  }
}

function accept(part: string): void {
  const next = value.value + part
  const all = part.length >= ghost.value.length
  setValue(next)
  ghost.value = ghost.value.slice(part.length)
  requestAnimationFrame(() => {
    const area = areaEl.value
    if (area) {
      area.focus()
      area.setSelectionRange(next.length, next.length)
    }
  })
  if (all) {
    ask(next)
  }
}

const showGhost = computed(() => ghost.value.length > 0 && atEnd.value)

function onKeyDown(event: KeyboardEvent): void {
  if (!showGhost.value) {
    return
  }
  const plain = !(event.metaKey || event.ctrlKey || event.altKey)
  if (event.key === 'Tab' && plain && !event.shiftKey) {
    event.preventDefault()
    accept(ghost.value)
  }
  else if (event.key === 'ArrowRight' && plain && caretAtEnd()) {
    event.preventDefault()
    accept(nextWord(ghost.value))
  }
  else if (event.key === 'Escape') {
    event.preventDefault()
    request++
    ghost.value = ''
  }
}

// Moving the caret off the end hides the suggestion; back at the end, it
// returns. Clicks and arrow keys both land here. React's onSelect also fires
// for plain caret moves, which the native `select` event does not.
function onSelect(): void {
  atEnd.value = caretAtEnd()
}
</script>

<template>
  <div :class="cn('w-full', props.class)">
    <div class="relative">
      <!--
        The mirror: the same text, laid out identically under the text
        box, with the suggestion after it. It also sets the height, so
        the box grows with the suggestion and never scrolls.
      -->
      <div
        aria-hidden="true"
        class="pointer-events-none min-h-32 px-4 py-3 text-[15px] leading-6 break-words whitespace-pre-wrap [@media(pointer:coarse)]:text-base"
      >
        <Mirror :batch="batch" :ghost="ghost" :show-ghost="showGhost" :value="value" />
      </div>
      <textarea
        ref="area"
        :aria-label="label"
        class="absolute inset-0 h-full w-full resize-none overflow-hidden bg-transparent px-4 py-3 text-[15px] leading-6 text-zinc-900 caret-zinc-900 outline-none placeholder:text-zinc-500 dark:text-zinc-100 dark:caret-zinc-100 dark:placeholder:text-zinc-400 [@media(pointer:coarse)]:text-base"
        :placeholder="placeholder"
        :spellcheck="false"
        :value="value"
        @focus="onSelect"
        @input="onInput"
        @keydown="onKeyDown"
        @keyup="onSelect"
        @mouseup="onSelect"
        @select="onSelect"
      />
    </div>
    <p aria-live="polite" class="sr-only">
      {{ showGhost ? spoken : '' }}
    </p>
    <AcceptBar
      :visible="showGhost"
      @accept="accept(ghost)"
      @word="accept(nextWord(ghost))"
    />
  </div>
</template>

<style>
.ai-autocomplete-word {
  animation: ai-autocomplete-in 180ms cubic-bezier(0.23, 1, 0.32, 1) both;
}
@keyframes ai-autocomplete-in {
  from { opacity: 0; filter: blur(2px); }
}
@media (prefers-reduced-motion: reduce) {
  .ai-autocomplete-word { animation-duration: 1ms; }
}
</style>
