<!-- The reference, with a copy button that confirms in place. -->
<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { COPIED_MS } from './defaults'

const props = defineProps<{
  /** The transaction reference to show and copy. */
  id: string
}>()

const copied = ref(false)

watch(copied, (value, _old, onCleanup) => {
  if (!value)
    return
  const timer = setTimeout(() => {
    copied.value = false
  }, COPIED_MS)
  onCleanup(() => clearTimeout(timer))
})

function copy(): void {
  navigator.clipboard
    ?.writeText(props.id)
    .then(() => {
      copied.value = true
    })
    .catch(() => {
      // Clipboard blocked (permissions, insecure origin): no tick.
    })
}

const icon = 'col-start-1 row-start-1 size-3 transition-[opacity,filter] duration-150 ease-out'
</script>

<template>
  <button
    :aria-label="copied ? 'Reference copied' : `Copy reference ${id}`"
    class="-mx-1.5 -my-1 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 font-mono text-zinc-600 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
    type="button"
    @click="copy"
  >
    {{ id }}
    <span aria-hidden="true" class="grid size-3 place-items-center">
      <Copy :class="cn(icon, copied ? 'opacity-0 blur-[2px]' : 'opacity-70')" />
      <Check
        :class="cn(
          icon,
          'text-emerald-600 dark:text-emerald-400',
          copied ? 'opacity-100' : 'opacity-0 blur-[2px]',
        )"
        :stroke-width="3"
      />
    </span>
  </button>
</template>
