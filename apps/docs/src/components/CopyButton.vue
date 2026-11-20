<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from '../i18n'

const props = defineProps<{
  /** 要复制的文字；传函数时在点击时才取（比如懒加载的源码）。 */
  text: string | (() => string | Promise<string>)
  label?: string
}>()

const { t } = useI18n()
const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy(): Promise<void> {
  const value = typeof props.text === 'function' ? await props.text() : props.text
  try {
    await navigator.clipboard.writeText(value)
  }
  catch {
    return
  }
  copied.value = true
  clearTimeout(timer)
  timer = setTimeout(() => copied.value = false, 1600)
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <button class="copy" type="button" :data-copied="copied" @click="copy">
    <Check v-if="copied" aria-hidden="true" />
    <Copy v-else aria-hidden="true" />
    <span>{{ copied ? t('copied') : (label ?? t('copy')) }}</span>
  </button>
</template>
