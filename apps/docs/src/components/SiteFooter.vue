<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../i18n'

const { t } = useI18n()
// 文案里的 {kokonut} 换成指向上游的链接。
const parts = computed(() => t('footer.disclaimer').split('{kokonut}'))
</script>

<template>
  <footer class="footer">
    <span>{{ parts[0] }}<a href="https://kokonutui.com">Kokonut UI</a>{{ parts[1] }}</span>
    <span>{{ t('footer.license') }}</span>
  </footer>
</template>
