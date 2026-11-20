<!-- 对应上游 content/docs/buttons/command-button.mdx 里 <Preview> 中的用法。 -->
<script setup lang="ts">
import { CommandButton } from '@/registry/kokonut-vue/components/kokonut-vue/CommandButton'
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-3">
    <CommandButton :global="false" />
    <CommandButton shortcut="c">
      New issue
    </CommandButton>
    <CommandButton shortcut="shift+n">
      New project
    </CommandButton>
  </div>
</template>
