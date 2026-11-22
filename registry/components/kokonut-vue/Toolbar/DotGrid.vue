<!-- The default canvas: a grid of dots drawn behind the dock. -->
<script setup lang="ts">
import { useId } from 'vue'

const id = `dots${useId().replace(/[^a-z0-9]/gi, '')}`
</script>

<template>
  <svg
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 size-full text-zinc-300 dark:text-zinc-800"
  >
    <defs>
      <pattern :id="id" height="20" patternUnits="userSpaceOnUse" width="20">
        <circle cx="1" cy="1" fill="currentColor" r="1" />
      </pattern>
    </defs>
    <rect :fill="`url(#${id})`" height="100%" width="100%" />
  </svg>
</template>
