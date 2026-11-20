<script setup lang="ts">
import type { CodeLang } from '../lib/highlight-render'
import { computed, onMounted, onServerPrefetch, ref, useTemplateRef, watch } from 'vue'
import { escapeHtml } from '../lib/highlight-render'

/**
 * 带高亮的代码块。预渲染时等 shiki 跑完，页面里直接带着高亮的标记；
 * 客户端 hydrate 时沿用预渲染的 DOM，只在代码变了（或是前端路由进来的、没有预渲染内容）时才动态加载 shiki 再高亮。
 * 高亮完成前显示纯文本，字体和行高相同，不会有布局偏移。
 */
const props = defineProps<{
  code: string
  /** 不传就一直是纯文本。 */
  lang?: CodeLang
}>()

const el = useTemplateRef<HTMLElement>('el')
const key = computed(() => `${props.lang}\0${props.code}`)
const html = ref('')
const doneFor = ref('')
const shown = computed(() => doneFor.value === key.value ? html.value : escapeHtml(props.code))

async function run(): Promise<void> {
  const current = key.value
  if (!props.lang)
    return
  try {
    const { highlight } = await import('../lib/highlight')
    const out = await highlight(props.code, props.lang)
    if (current === key.value) {
      html.value = out
      doneFor.value = current
    }
  }
  catch {
    // 高亮失败就留着纯文本。
  }
}

onServerPrefetch(run)
onMounted(() => {
  if (!el.value?.hasAttribute('data-hl'))
    run()
})
watch(key, run)
</script>

<template>
  <pre ref="el" tabindex="0" :data-hl="doneFor === key ? '' : undefined" v-html="shown" />
</template>
