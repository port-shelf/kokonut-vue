<!--
  Toaster: where the toasts land. Stacked when idle, fanned out while the pointer or focus is on it.
  Ported from Kokonut UI's promise-toast (https://kokonutui.com/docs/feedback/promise-toast, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { PromiseToaster } from './usePromiseToast'
import { AnimatePresence, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import ToastItem from './ToastItem.vue'
import { emptyToaster } from './usePromiseToast'

export interface ToasterProps {
  /** What `usePromiseToast()` returned. */
  toaster?: PromiseToaster
  /** Extra classes merged onto the section. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ToasterProps>(), {
  toaster: () => emptyToaster(),
})

const expanded = ref(false)
const tabHidden = ref(false)

// Timers stop while the tab is in the background, so nothing is missed.
function onVisibility(): void {
  tabHidden.value = document.hidden
}

onMounted(() => document.addEventListener('visibilitychange', onVisibility))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisibility))

// Newest first, so index 0 sits in front.
const ordered = computed(() => [...props.toaster.toasts].reverse())
const busy = computed(() => props.toaster.toasts.some(t => t.status === 'loading'))

// Removing the focused element (a toast that was just dismissed) fires
// focusout here but not in React, so a blur from an element that is gone a
// moment later is not the focus leaving.
function handleBlur(event: FocusEvent): void {
  const target = event.target as Node
  if ((event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null))
    return
  queueMicrotask(() => {
    if (target.isConnected)
      expanded.value = false
  })
}

function handlePointerEnter(event: PointerEvent): void {
  if (event.pointerType === 'mouse')
    expanded.value = true
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
    <section
      v-bind="$attrs"
      aria-label="Notifications"
      aria-live="polite"
      :class="cn('relative h-[232px]', props.class)"
      :data-state="busy ? 'busy' : 'idle'"
      @focusin="expanded = true"
      @focusout="handleBlur"
      @pointerenter="handlePointerEnter"
      @pointerleave="expanded = false"
    >
      <ol class="absolute inset-x-0 bottom-0">
        <AnimatePresence :initial="false">
          <ToastItem
            v-for="(toast, index) in ordered"
            :key="toast.id"
            :expanded="expanded"
            :index="index"
            :paused="expanded || tabHidden"
            :toast="toast"
            @dismiss="props.toaster.dismiss(toast.id)"
            @retry="props.toaster.retry(toast)"
            @undo="props.toaster.undo(toast)"
          />
        </AnimatePresence>
      </ol>
    </section>
  </MotionConfig>
</template>
