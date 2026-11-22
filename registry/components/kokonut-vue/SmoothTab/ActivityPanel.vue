<script setup lang="ts">
const ACTIVITY = [
  ['Deploy #418 promoted to production', '2m'],
  ['Preview built for fix/auth-redirect', '14m'],
  ['Environment variable rotated', '1h'],
  ['Domain app.example.com verified', '3h'],
]
</script>

<template>
  <ol class="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
    <li
      v-for="[text, time] in ACTIVITY"
      :key="text"
      class="flex items-center justify-between gap-3 py-2.5 first:pt-0"
    >
      <span class="truncate text-sm text-zinc-700 dark:text-zinc-300">{{ text }}</span>
      <span class="shrink-0 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">{{ time }}</span>
    </li>
  </ol>
</template>
