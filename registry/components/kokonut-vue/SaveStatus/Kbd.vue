<!--
  Kbd: a small keycap for the shortcut hint.
  Ported from the Kbd helper in Kokonut UI's save-status (https://kokonutui.com/docs/feedback/save-status, MIT).
-->
<template>
  <kbd class="flex h-5 min-w-5 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 px-1 font-sans text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
    <slot />
  </kbd>
</template>
