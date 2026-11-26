<!--
  One word of the answer: plain, or a button that opens the alternatives.
  Ported from the TokenView helper in Kokonut UI's ai-token-alternatives (https://kokonutui.com/docs/ai/ai-token-alternatives, MIT).
-->
<script setup lang="ts">
import type { Token } from '.'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

const props = defineProps<{
  token: Token
  heat: boolean
  active: boolean
  edited: boolean
  /** Receives the word's button so the parent can focus it. */
  setRef: (node: unknown) => void
}>()

const emit = defineEmits<{
  toggle: []
}>()

// The less sure the model was, the warmer the word in the confidence view.
const warmth = computed(() => props.heat ? Math.max(0, (0.95 - props.token.p) / 0.75) : 0)
const style = computed(() => ({
  backgroundColor: `rgb(234 88 12 / ${(warmth.value * 0.32).toFixed(3)})`,
}))
const enter = {
  initial: { opacity: 0, filter: 'blur(3px)' },
  animate: { opacity: 1, filter: 'blur(0px)' },
  transition: { duration: 0.28, ease: EASE_OUT },
}
</script>

<template>
  <template v-if="token.lead">
    {{ token.lead }}
  </template>
  <motion.span
    v-if="!token.slot"
    v-bind="enter"
    class="rounded-[3px] transition-[background-color] duration-300 [box-decoration-break:clone]"
    :style="style"
  >
    {{ token.word }}
  </motion.span>
  <motion.button
    v-else
    :ref="setRef"
    v-bind="enter"
    :aria-expanded="active"
    aria-haspopup="listbox"
    :aria-label="`${token.word}, ${Math.round(token.p * 100)}% likely. Show alternatives`"
    :class="cn(
      '-mx-0.5 cursor-pointer rounded-[4px] px-0.5 underline decoration-[1.5px] underline-offset-[5px] outline-hidden transition-[background-color,text-decoration-color] duration-150 [box-decoration-break:clone] focus-visible:ring-2 focus-visible:ring-orange-700 dark:focus-visible:ring-orange-400',
      edited
        ? 'decoration-orange-600 decoration-solid dark:decoration-orange-400'
        : 'decoration-zinc-400 decoration-dotted dark:decoration-zinc-500',
      active
        ? 'bg-orange-500/10 dark:bg-orange-400/15'
        : 'hover:bg-orange-500/[0.06] dark:hover:bg-orange-400/10',
    )"
    :style="heat ? style : undefined"
    type="button"
    @click="emit('toggle')"
  >
    {{ token.word }}
  </motion.button>
</template>
