<!-- 对应上游 content/docs/buttons/particle-button.mdx 里 <Preview> 中的用法（ParticleButtonDemo）。 -->
<script setup lang="ts">
import { ParticleButton } from '@/registry/kokonut-vue/components/kokonut-vue/ParticleButton'

// Docs demo only: saving pretends to take a moment, and every third try
// fails so the error state shows too.
let attempts = 0

function save(): Promise<void> {
  attempts += 1
  const fails = attempts % 3 === 0
  return new Promise<void>((resolve, reject) => {
    setTimeout(() => (fails ? reject(new Error('Network error')) : resolve()), 1100)
  })
}
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-3">
    <ParticleButton :on-click="save" />
    <ParticleButton :on-click="save" pending-label="Publishing" success-label="Published" variant="outline">
      Publish
    </ParticleButton>
  </div>
</template>
