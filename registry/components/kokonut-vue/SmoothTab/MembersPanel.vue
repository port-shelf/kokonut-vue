<script setup lang="ts">
const MEMBERS = [
  ['AL', 'Avery Lane', 'Owner'],
  ['JR', 'Jordan Reyes', 'Admin'],
  ['SK', 'Sam Kato', 'Developer'],
  ['RM', 'Riley Moss', 'Viewer'],
]
</script>

<template>
  <ul class="flex flex-col gap-3">
    <li v-for="[initials, name, role] in MEMBERS" :key="name" class="flex items-center gap-3">
      <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-medium text-[11px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">{{ initials }}</span>
      <span class="flex-1 truncate text-sm text-zinc-800 dark:text-zinc-200">{{ name }}</span>
      <span class="text-xs text-zinc-500 dark:text-zinc-400">{{ role }}</span>
    </li>
  </ul>
</template>
