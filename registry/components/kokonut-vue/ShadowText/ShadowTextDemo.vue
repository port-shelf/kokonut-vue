<!--
  Shadow Text demo: a sundial headline over a dark or cream card, with the time the shadows are set for.
  Ported from Kokonut UI's shadow-text (https://kokonutui.com/docs/texts/shadow-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import ShadowText from './ShadowText.vue'

export interface ShadowTextDemoProps {
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ShadowTextDemoProps>(), {
  class: undefined,
})

const time = ref<string | null>(null)
let id = 0
onMounted(() => {
  const read = (): void => {
    time.value = new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    })
  }
  read()
  id = window.setInterval(read, 30_000)
})
onBeforeUnmount(() => window.clearInterval(id))
</script>

<template>
  <div
    :class="cn(
      'relative flex min-h-[460px] w-full flex-col items-center justify-center gap-6 overflow-hidden rounded-2xl bg-[#f2efe9] px-6 py-16 text-center dark:bg-zinc-900',
      props.class,
    )"
  >
    <ShadowText
      as="h2"
      class="max-w-3xl text-balance font-semibold text-5xl text-zinc-900 tracking-[-0.04em] sm:text-7xl dark:text-zinc-100"
    >
      Golden hour, every day.
    </ShadowText>
    <p class="max-w-md text-balance text-base text-zinc-600 leading-relaxed dark:text-zinc-400">
      Lumen tells you when the light is best for photos near you, down to the
      minute, and where to stand when it comes.
    </p>
    <a
      class="inline-flex h-10 items-center rounded-full bg-zinc-900 px-5 font-medium text-sm text-white transition-colors duration-150 hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      href="#get"
    >
      Get Lumen
    </a>
    <p class="absolute bottom-4 left-5 font-mono text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400">
      {{ time ? `Shadows set for ${time}` : '' }}
    </p>
  </div>
</template>
