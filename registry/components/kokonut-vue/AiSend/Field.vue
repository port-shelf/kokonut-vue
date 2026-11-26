<!--
  Field: one label and value row of the draft's header.
  Ported from the Field helper in Kokonut UI's ai-send (https://kokonutui.com/docs/ai/ai-send, MIT).
-->
<script setup lang="ts">
defineProps<{
  /** The row's label, e.g. "To". */
  label: string
}>()
</script>

<template>
  <div class="flex h-10 items-center gap-3">
    <dt class="w-14 shrink-0 text-zinc-500 dark:text-zinc-400">
      {{ label }}
    </dt>
    <dd class="min-w-0 truncate">
      <slot />
    </dd>
  </div>
</template>
