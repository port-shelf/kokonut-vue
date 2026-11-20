<!-- 对应上游 content/docs/texts/glitch-text.mdx 里 <Preview> 中的用法（glitch-text-demo.tsx）。 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { GlitchText } from '@/registry/kokonut-vue/components/kokonut-vue/GlitchText'

const STATUSES = ['Connecting', 'Online', 'Syncing', 'Degraded', 'Offline']

const index = ref(0)
let id: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  id = setInterval(() => {
    index.value = (index.value + 1) % STATUSES.length
  }, 2400)
})
onBeforeUnmount(() => clearInterval(id))
</script>

<template>
  <div class="@container flex w-full flex-col items-center gap-10 py-8">
    <GlitchText
      as="h2"
      class="font-semibold @lg:text-7xl text-5xl tracking-tight"
      text="Signal Text"
    />
    <div class="flex items-baseline gap-3 font-mono text-sm">
      <span class="text-zinc-500 dark:text-zinc-400">status</span>
      <GlitchText
        class="font-medium text-2xl"
        intensity="strong"
        :text="STATUSES[index]"
        trigger="change"
      />
    </div>
  </div>
</template>
