<!--
  Shadow Text: a headline that works as a sundial. Each letter casts a long, soft shadow set by the reader's clock, and the pointer turns into a lamp when it comes near.
  Ported from Kokonut UI's shadow-text (https://kokonutui.com/docs/texts/shadow-text, MIT).
-->
<script setup lang="ts">
import type { Component, HTMLAttributes, VNode } from 'vue'
import { Comment, Fragment, onBeforeUnmount, onMounted, Text, useSlots, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { setupShadows } from './shadow-text'

export interface ShadowTextProps {
  /** Element to render, e.g. "h2" for a heading. */
  as?: string | Component
  /**
   * Light the letters like a sundial: the sun rises on the left at 6am,
   * stands high at noon and sets on the right at 8pm, by the reader's clock.
   * With false the light rests just after noon.
   */
  clock?: boolean
  /** Let the pointer take over as the light while it's near the text. */
  interactive?: boolean
  /** The longest a shadow gets, in em. */
  reach?: number
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ShadowTextProps>(), {
  as: 'p',
  clock: true,
  interactive: true,
  reach: 1.1,
})

defineSlots<{
  /** The text to light. Plain text only. */
  default?: () => VNode[]
}>()

const slots = useSlots()
const rootRef = useTemplateRef<HTMLElement>('root')

function textOf(nodes: VNode[] | undefined): string {
  let out = ''
  for (const node of nodes ?? []) {
    if (node.type === Comment) {
      continue
    }
    if (node.type === Text || typeof node.children === 'string') {
      out += String(node.children)
    }
    else if (node.type === Fragment && Array.isArray(node.children)) {
      out += textOf(node.children as VNode[])
    }
  }
  return out
}

function readText(): string {
  // Vue keeps the whitespace around slot text that JSX would trim.
  return textOf(slots.default?.()).trim()
}

let cleanup: (() => void) | undefined
function run(): void {
  cleanup?.()
  cleanup = undefined
  const root = rootRef.value
  if (root) {
    cleanup = setupShadows(root, {
      clock: props.clock,
      interactive: props.interactive,
      reach: props.reach,
    })
  }
}
onMounted(run)
// The letters are rendered from the text, so a new text restarts the effect too.
watch(() => [readText(), props.clock, props.interactive, props.reach], run, { flush: 'post' })
onBeforeUnmount(() => {
  cleanup?.()
  cleanup = undefined
})

function wordsOf(text: string): string[][] {
  return text.split(' ').map(word => [...word])
}
</script>

<template>
  <component
    :is="as"
    ref="root"
    :class="cn(
      '[--shadow-strength:1] [--shadow:24_24_27] dark:[--shadow-strength:1.7] dark:[--shadow:0_0_0]',
      props.class,
    )"
  >
    <span class="sr-only">{{ readText() }}</span>
    <span aria-hidden="true">
      <span v-for="(word, w) in wordsOf(readText())" :key="`${word.join('')}-${w}`">
        <span class="inline-block whitespace-nowrap">
          <span
            v-for="(char, c) in word"
            :key="`${char}-${c}`"
            class="inline-block"
            data-letter=""
          >{{ char }}</span>
        </span>
        <template v-if="w < wordsOf(readText()).length - 1">{{ ' ' }}</template>
      </span>
    </span>
  </component>
</template>
