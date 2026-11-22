<template>
  <div class="flex h-full flex-col gap-5">
    <div class="flex items-baseline justify-between">
      <p class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
        Pro plan
      </p>
      <p class="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
        $20 / month
      </p>
    </div>
    <div>
      <div class="mb-1.5 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span>Bandwidth</span>
        <span class="tabular-nums">64 / 100 GB</span>
      </div>
      <div class="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
        <div class="h-full w-[64%] rounded-full bg-zinc-900 dark:bg-zinc-100" />
      </div>
    </div>
    <p class="mt-auto text-xs text-zinc-500 dark:text-zinc-400">
      Next invoice on Nov 1 · Card ending 4242
    </p>
  </div>
</template>
