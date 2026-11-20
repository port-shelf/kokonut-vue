<script setup lang="ts">
import { computed } from 'vue'
import { PACKAGE_MANAGERS, RUNNERS, usePackageManager } from '../composables/usePackageManager'
import { useI18n } from '../i18n'
import CopyButton from './CopyButton.vue'

const props = defineProps<{
  /** 命令里 runner 后面的部分，如 `shadcn-vue@latest add https://…`。 */
  args: string
  /** 是否显示包管理器标签。 */
  tabs?: boolean
}>()

const { t } = useI18n()
const pm = usePackageManager()
const runner = computed(() => RUNNERS[pm.value])
const command = computed(() => `${runner.value} ${props.args}`)
</script>

<template>
  <div class="cmd stacked">
    <div class="cmd-head">
      <div v-if="tabs" class="cmd-tabs" role="tablist" :aria-label="t('pm.label')">
        <button
          v-for="name in PACKAGE_MANAGERS"
          :key="name"
          role="tab"
          type="button"
          :aria-selected="pm === name"
          @click="pm = name"
        >
          {{ name }}
        </button>
      </div>
      <CopyButton :text="command" />
    </div>
    <div class="cmd-line">
      <span class="bin">{{ runner }}</span> {{ args }}
    </div>
  </div>
</template>
