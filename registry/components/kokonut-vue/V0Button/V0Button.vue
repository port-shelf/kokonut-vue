<!--
  V0 Button: an "Open in v0" link that sends a component's registry JSON to v0.dev for instant editing.
  Ported from Kokonut UI's v0-button (https://kokonutui.com/docs/buttons/v0-button, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ButtonVariants } from '@/registry/kokonut-vue/ui/button'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { Button } from '@/registry/kokonut-vue/ui/button'

export interface V0ButtonProps {
  /** Registry item name. Used to build the default `url`. */
  name?: string
  /** Registry item JSON to open in v0. Defaults to the KokonutUI entry for `name`. */
  url?: string
  /** Button style, from the shadcn-vue `buttonVariants`. */
  variant?: ButtonVariants['variant']
  /** Button size, from the shadcn-vue `buttonVariants`. */
  size?: ButtonVariants['size']
  /** Extra classes merged onto the link element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<V0ButtonProps>(), {
  name: 'liquid-glass-card',
})

const REGISTRY_URL = 'https://kokonutui.com/r'

const href = computed(() => `https://v0.dev/chat/api/open?url=${encodeURIComponent(props.url ?? `${REGISTRY_URL}/${props.name}.json`)}`)
</script>

<template>
  <Button
    aria-label="Open in v0"
    as-child
    :variant="variant"
    :size="size"
    :class="cn(
      'gap-1 rounded-lg bg-black px-3 text-white text-xs shadow-none transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-zinc-800 motion-safe:active:scale-[0.97] dark:bg-white dark:text-black dark:hover:bg-zinc-200',
      props.class,
    )"
  >
    <a :href="href" rel="noreferrer" target="_blank">
      Open in{{ ' ' }}
      <svg aria-hidden="true" fill="none" viewBox="0 0 40 20" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M23.3919 0H32.9188C36.7819 0 39.9136 3.13165 39.9136 6.99475V16.0805H36.0006V6.99475C36.0006 6.90167 35.9969 6.80925 35.9898 6.71766L26.4628 16.079C26.4949 16.08 26.5272 16.0805 26.5595 16.0805H36.0006V19.7762H26.5595C22.6964 19.7762 19.4788 16.6139 19.4788 12.7508V3.68923H23.3919V12.7508C23.3919 12.9253 23.4054 13.0977 23.4316 13.2668L33.1682 3.6995C33.0861 3.6927 33.003 3.68923 32.9188 3.68923H23.3919V0Z"
          fill="currentColor"
        />
        <path
          d="M13.7688 19.0956L0 3.68759H5.53933L13.6231 12.7337V3.68759H17.7535V17.5746C17.7535 19.6705 15.1654 20.6584 13.7688 19.0956Z"
          fill="currentColor"
        />
      </svg>
    </a>
  </Button>
</template>
