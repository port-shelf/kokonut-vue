<!-- 对应上游 content/docs/buttons/tear-button.mdx 里 <Preview> 中的用法：三个 TearButton，分别是默认、muted（Ticket 图标）、danger（X 图标）。 -->
<script setup lang="ts">
import { Ticket, X } from '@lucide/vue'
import { TearButton } from '@/registry/kokonut-vue/components/kokonut-vue/TearButton'
</script>

<template>
  <div class="flex flex-col items-center gap-6">
    <TearButton />
    <TearButton
      confirmed-description="20% off applied at checkout"
      confirmed-label="Coupon redeemed"
      description="Tear off to use 20% off"
      label="Redeem coupon"
      tone="muted"
    >
      <template #icon>
        <Ticket class="size-4" />
      </template>
    </TearButton>
    <TearButton
      confirmed-description="Access until 14 November"
      confirmed-label="Plan cancelled"
      description="Tear off to end your plan"
      label="Cancel Pro plan"
      tone="danger"
    >
      <template #icon>
        <X class="size-4" />
      </template>
    </TearButton>
  </div>
</template>
