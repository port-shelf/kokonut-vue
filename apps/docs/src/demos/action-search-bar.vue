<!-- 对应上游 content/docs/navigation/action-search-bar.mdx 里 <Preview> 中的 ActionSearchBarDemo（components/mdx/demos/action-search-bar-demo.tsx）：<div className="flex min-h-[500px] w-full justify-center px-4 pt-6"><ActionSearchBar onSelect={run} /></div>。 -->
<script setup lang="ts">
import type { CommandItem } from '@/registry/kokonut-vue/components/kokonut-vue/ActionSearchBar'
import { ActionSearchBar } from '@/registry/kokonut-vue/components/kokonut-vue/ActionSearchBar'

function wait(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })
}

/**
 * Docs demo only: actions pretend to do work for a moment so the row's
 * spinner shows; links resolve at once.
 */
function run(item: CommandItem): Promise<void> | undefined {
  return item.href ? undefined : wait(700)
}
</script>

<template>
  <div class="flex min-h-[500px] w-full justify-center px-4 pt-6">
    <ActionSearchBar :on-select="run" />
  </div>
</template>
