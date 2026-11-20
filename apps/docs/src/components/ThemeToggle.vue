<script setup lang="ts">
import { Monitor, Moon, Sun } from '@lucide/vue'
import { computed } from 'vue'
import { useTheme } from '../composables/useTheme'
import { useI18n } from '../i18n'

const { t } = useI18n()
const { choice, cycle } = useTheme()
const name = computed(() => t(`theme.${choice.value}`))
</script>

<template>
  <button class="icon-btn" type="button" :aria-label="t('theme.label', { theme: name })" @click="cycle">
    <Sun v-if="choice === 'light'" aria-hidden="true" />
    <Moon v-else-if="choice === 'dark'" aria-hidden="true" />
    <Monitor v-else aria-hidden="true" />
    <span>{{ name }}</span>
  </button>
</template>
