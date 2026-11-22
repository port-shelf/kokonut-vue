<!--
  PhaseIcon: the glyph inside the round badge for each phase.
  Ported from the PhaseIcon helper in Kokonut UI's inline-alert (https://kokonutui.com/docs/feedback/inline-alert, MIT).
-->
<script setup lang="ts">
import type { Phase } from './defaults'
import { CircleAlert, CircleCheck, LoaderCircle, Rocket } from '@lucide/vue'

defineProps<{
  /** Which phase of the alert to draw. */
  phase: Phase
}>()
</script>

<template>
  <LoaderCircle v-if="phase === 'retrying'" aria-hidden="true" class="size-4 animate-spin" />
  <Rocket v-else-if="phase === 'deployed'" aria-hidden="true" class="size-4" />
  <CircleCheck v-else-if="phase === 'passed' || phase === 'deploying'" aria-hidden="true" class="size-4" />
  <CircleAlert v-else aria-hidden="true" class="size-4" />
</template>
