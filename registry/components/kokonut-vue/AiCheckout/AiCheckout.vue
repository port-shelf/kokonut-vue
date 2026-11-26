<!--
  AI Checkout: an order the assistant puts together, paid without leaving the chat.
  Ported from Kokonut UI's ai-checkout (https://kokonutui.com/docs/ai/ai-checkout, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { CheckoutDetails } from '.'
import type { Status } from './utils'
import { Lock } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AutoHeight from './AutoHeight.vue'
import BagStack from './BagStack.vue'
import CardChip from './CardChip.vue'
import { DEMO } from './defaults'
import Line from './Line.vue'
import PayButton from './PayButton.vue'
import Receipt from './Receipt.vue'
import Rolling from './Rolling.vue'
import Stepper from './Stepper.vue'
import { DEMO_TEXT, demoPay, EASE_OUT, formatMoney, reason } from './utils'

export interface AiCheckoutProps {
  /** The user's message, drawn as a bubble. Only the demo draws one by default. */
  prompt?: string
  /** What the assistant says before the order. */
  message?: string
  /** What it says once paid. */
  confirmation?: string
  /** The order, usually a tool's output. Leave it out for the demo. */
  checkout?: CheckoutDetails
  /**
   * Charges the card for this many items, with the total in cents. Resolve
   * with an order number for the receipt. Throw and the order comes back with
   * the error's message under it, so they can try again. The demo waits a
   * moment and resolves.
   */
  onPay?: (quantity: number, total: number) => Promise<string>
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AiCheckoutProps>(), {
  prompt: undefined,
  message: undefined,
  confirmation: undefined,
  checkout: undefined,
  onPay: undefined,
})

const emit = defineEmits<{
  /** Called when they change how many. */
  quantityChange: [quantity: number]
}>()

const checkout = computed(() => props.checkout ?? DEMO)
// The chat text around the card: the demo's only when it's the demo.
const shown = computed(() => {
  if (props.checkout !== undefined) {
    return { prompt: props.prompt, message: props.message, confirmation: props.confirmation }
  }
  return {
    prompt: props.prompt ?? DEMO_TEXT.prompt,
    message: props.message ?? DEMO_TEXT.message,
    confirmation: props.confirmation ?? DEMO_TEXT.confirmation,
  }
})
const item = computed(() => checkout.value.item)

const status = ref<Status>('review')
const quantity = ref(checkout.value.item.quantity)
const orderId = ref('')
const error = ref<string>()

const subtotal = computed(() => item.value.unitPrice * quantity.value)
const tax = computed(() => Math.round(subtotal.value * checkout.value.taxRate))
const total = computed(() => subtotal.value + tax.value)
function money(cents: number): string {
  return formatMoney(cents, checkout.value.currency ?? 'USD')
}

// Holds the drawn check for a beat, then folds into the receipt.
let receiptTimer: ReturnType<typeof setTimeout> | undefined
watch(status, (next) => {
  clearTimeout(receiptTimer)
  if (next !== 'paid') {
    return
  }
  receiptTimer = setTimeout(() => {
    status.value = 'receipt'
  }, 900)
}, { flush: 'post' })
onBeforeUnmount(() => clearTimeout(receiptTimer))

async function pay(): Promise<void> {
  status.value = 'paying'
  error.value = undefined
  try {
    orderId.value = await (props.onPay ?? demoPay)(quantity.value, total.value)
    status.value = 'paid'
  }
  catch (e) {
    error.value = reason(e)
    status.value = 'review'
  }
}

function changeQuantity(n: number): void {
  quantity.value = n
  error.value = undefined
  emit('quantityChange', n)
}

const locked = computed(() => status.value !== 'review')
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn('flex w-full max-w-md flex-col gap-4', props.class)"
      :data-state="error && status === 'review' ? 'error' : status"
    >
      <p
        v-if="shown.prompt"
        class="max-w-[85%] self-end text-pretty rounded-2xl rounded-br-md bg-zinc-100 px-3.5 py-2 text-[14px] text-zinc-800 leading-snug dark:bg-zinc-800 dark:text-zinc-100"
      >
        {{ shown.prompt }}
      </p>
      <p
        v-if="shown.message"
        class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
      >
        {{ shown.message }}
      </p>

      <AutoHeight class="rounded-[22px] bg-black/[0.04] dark:bg-white/[0.06]">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.div
            v-if="status === 'receipt'"
            key="receipt"
            :animate="{ opacity: 1, filter: 'blur(0px)' }"
            :initial="{ opacity: 0, filter: 'blur(4px)' }"
            :transition="{ duration: 0.35, ease: EASE_OUT, delay: 0.1 }"
          >
            <Receipt
              :delivery="checkout.delivery"
              :merchant="checkout.merchant"
              :order-id="orderId"
              :total="money(total)"
            />
          </motion.div>
          <motion.div
            v-else
            key="order"
            :exit="{ opacity: 0, filter: 'blur(4px)' }"
            :transition="{ duration: 0.2 }"
          >
            <div class="flex h-8 items-center justify-between px-3 text-[12px] text-zinc-600 dark:text-zinc-400">
              <span class="font-medium text-zinc-700 dark:text-zinc-300">
                {{ checkout.merchant }}
              </span>
              <span class="flex items-center gap-1">
                <Lock aria-hidden="true" class="size-3" />
                Secure checkout
              </span>
            </div>

            <div class="rounded-[18px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/[0.08]">
              <div class="flex items-center gap-3 p-3.5">
                <span v-if="item.icon" class="flex size-11 shrink-0 items-center justify-center">
                  <component :is="item.icon" />
                </span>
                <BagStack v-else :count="quantity" />
                <div class="min-w-0 flex-1">
                  <p class="truncate font-medium text-[14px] text-zinc-900 dark:text-zinc-100">
                    {{ item.title }}
                  </p>
                  <p class="mt-0.5 truncate text-[12.5px] text-zinc-500 dark:text-zinc-400">
                    {{ `${money(item.unitPrice)} · ${item.subtitle}` }}
                  </p>
                </div>
                <Stepper
                  :disabled="locked"
                  :max="item.maxQuantity ?? 9"
                  :value="quantity"
                  @change="changeQuantity"
                />
              </div>

              <dl class="mx-3.5 space-y-1 border-black/[0.08] border-t border-dashed py-3 text-[13px] dark:border-white/10">
                <Line label="Subtotal" :value="money(subtotal)" />
                <Line label="Shipping" value="Free" />
                <Line label="Tax" :value="money(tax)" />
              </dl>
              <div class="flex items-baseline justify-between border-black/[0.06] border-t px-3.5 py-3 dark:border-white/[0.08]">
                <span class="font-medium text-[14px] text-zinc-900 dark:text-zinc-100">
                  Total
                </span>
                <Rolling
                  class="font-semibold text-[17px] text-zinc-900 tracking-tight dark:text-zinc-100"
                  :value="money(total)"
                />
              </div>
            </div>

            <div class="flex items-center gap-3 py-1 pr-1 pl-3">
              <span class="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-zinc-600 dark:text-zinc-300">
                <CardChip />
                <span class="whitespace-nowrap tabular-nums tracking-wide">{{ `•••• ${checkout.cardLast4}` }}</span>
                <span class="hidden truncate text-zinc-600 sm:inline dark:text-zinc-400">{{ `· ${checkout.delivery}` }}</span>
              </span>
              <PayButton
                :label="`Pay ${money(total)}`"
                :status="status"
                @pay="pay"
              />
            </div>
            <AnimatePresence :initial="false">
              <motion.p
                v-if="error"
                key="error"
                :animate="{ height: 'auto', opacity: 1 }"
                class="overflow-hidden px-3 text-[12.5px] text-rose-700 dark:text-rose-400"
                :exit="{ height: 0, opacity: 0 }"
                :initial="{ height: 0, opacity: 0 }"
                :transition="{ duration: 0.2, ease: EASE_OUT }"
              >
                <span class="block pb-2">{{ error }}</span>
              </motion.p>
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </AutoHeight>

      <AnimatePresence>
        <motion.p
          v-if="status === 'receipt' && shown.confirmation"
          :animate="{ opacity: 1, filter: 'blur(0px)', y: 0 }"
          class="text-pretty text-[15px] text-zinc-800 leading-7 dark:text-zinc-200"
          :initial="{ opacity: 0, filter: 'blur(4px)', y: 4 }"
          :transition="{ duration: 0.4, ease: EASE_OUT, delay: 0.4 }"
        >
          {{ shown.confirmation }}
        </motion.p>
      </AnimatePresence>
      <p aria-live="polite" class="sr-only">
        {{ status === 'paying' ? 'Processing payment' : '' }}{{ status === 'paid' || status === 'receipt' ? 'Payment complete' : '' }}{{ error ?? '' }}
      </p>
    </div>
  </MotionConfig>
</template>
