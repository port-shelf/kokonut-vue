<script setup lang="ts">
import type { PromptAttachment } from '.'
import { FileText, X } from '@lucide/vue'
import { motion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{
  attachment: PromptAttachment
}>()

const emit = defineEmits<{
  remove: []
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const

const file = computed(() => props.attachment.file)
const isImage = computed(() => file.value.type.startsWith('image/'))
const previewUrl = ref<string | null>(null)

// Object URLs are created after mount and revoked on unmount, so a
// removed chip doesn't keep its image in memory.
onMounted(() => {
  if (isImage.value)
    previewUrl.value = URL.createObjectURL(file.value)
})
onBeforeUnmount(() => {
  if (previewUrl.value)
    URL.revokeObjectURL(previewUrl.value)
})

function formatSize(bytes: number): string {
  if (bytes < 1024)
    return `${bytes} B`
  if (bytes < 1024 * 1024)
    return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
</script>

<template>
  <motion.li
    :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
    class="flex h-11 max-w-52 items-center gap-2 rounded-xl bg-black/[0.03] py-1 pr-1.5 pl-1 ring-1 ring-black/5 dark:bg-white/5 dark:ring-white/10"
    :exit="{ opacity: 0, filter: 'blur(2px)', transition: { duration: 0.12, ease: EASE_OUT } }"
    :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
    layout="position"
    :transition="{ duration: 0.2, ease: EASE_OUT }"
  >
    <span class="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-black/5 text-black/50 dark:bg-white/10 dark:text-white/60">
      <img v-if="previewUrl" alt="" class="size-full object-cover" height="36" :src="previewUrl" width="36">
      <FileText v-else aria-hidden="true" class="size-4" />
    </span>
    <span class="min-w-0 flex-1 leading-tight">
      <span class="block truncate text-xs text-black dark:text-white">
        {{ file.name }}
      </span>
      <span class="block text-[10px] text-black/50 tabular-nums dark:text-white/50">
        {{ formatSize(file.size) }}
      </span>
    </span>
    <button
      :aria-label="`Remove ${file.name}`"
      class="flex size-6 shrink-0 items-center justify-center rounded-full text-black/40 transition-colors duration-150 hover:bg-black/5 hover:text-black focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-blue-500 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
      type="button"
      @click="emit('remove')"
    >
      <X aria-hidden="true" class="size-3.5" />
    </button>
  </motion.li>
</template>
