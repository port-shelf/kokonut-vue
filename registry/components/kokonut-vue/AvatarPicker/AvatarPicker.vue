<!--
  Avatar Picker: onboarding avatar picker. Faces are generated from the display name, morph live as it is typed, and can be spun like a coin: drag or flick it sideways, tap it, or press shuffle. Five slots keep options to compare; picking one flies it into the preview and sends the previous face back to its slot.
  Ported from Kokonut UI's avatar-picker (https://kokonutui.com/docs/inputs/avatar-picker, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AvatarValue } from './face'
import { ArrowRight, Dices } from '@lucide/vue'
import { LayoutGroup, motion, MotionConfig, useReducedMotion, useTransform } from 'motion-v'
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Coin from './Coin.vue'
import { BEZEL, FLY, MIN_NAME, SHUFFLE_SPRING, SLOT_COUNT, TICK_LINES } from './defaults'
import { avatarSeed, createFace, pad3, round2 } from './face'
import MorphingFace from './MorphingFace.vue'
import { toElement, useDragSpin, useInView, useLivingEyes, useSpinner } from './motion'

export interface AvatarPickerProps {
  /** Controlled value. */
  value?: AvatarValue
  /** Initial value when uncontrolled. */
  defaultValue?: Partial<AvatarValue>
  /** Form field name; a hidden input carries the avatar seed. */
  name?: string
  title?: string
  description?: string
  submitLabel?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<AvatarPickerProps>(), {
  value: undefined,
  defaultValue: undefined,
  name: undefined,
  title: 'Pick your avatar',
  description: 'Made from your name. Spin it or pick one.',
  submitLabel: 'Continue',
})

const emit = defineEmits<{
  /** Called when the name changes or a face lands. */
  'change': [value: AvatarValue & { seed: string, description: string }]
  /** Called when the name changes or a face lands, with the plain value, so `v-model:value` works. */
  'update:value': [value: AvatarValue]
  /** Called by the submit button. */
  'complete': [value: AvatarValue & { seed: string }]
}>()

const uid = useId()
const reduceMotion = useReducedMotion()
const startVariant = props.defaultValue?.variant ?? 0
const internalName = ref(props.defaultValue?.displayName ?? 'Robin Vale')
const slots = ref(Array.from({ length: SLOT_COUNT }, (_, i) => startVariant + i * 7))
const selected = ref(0)
const focusIndex = ref(0)
const announcement = ref('')
const rootRef = useTemplateRef<HTMLDivElement>('root')
const coinEl = shallowRef<HTMLElement | null>(null)
const slotEls: (HTMLButtonElement | null)[] = []

const displayName = computed(() => props.value?.displayName ?? internalName.value)
const variant = computed(() => props.value?.variant ?? slots.value[selected.value] ?? 0)

// Keep the selected slot in step with a controlled variant.
watch([() => props.value?.variant, selected], ([controlledVariant, slot]) => {
  if (controlledVariant === undefined)
    return
  if (slots.value[slot] !== controlledVariant)
    slots.value = slots.value.map((v, i) => (i === slot ? controlledVariant : v))
}, { immediate: true })

function notify(next: AvatarValue, announce: boolean): void {
  const seed = avatarSeed(next.displayName, next.variant)
  const face = createFace(seed)
  emit('change', { ...next, seed, description: face.description })
  emit('update:value', next)
  if (announce)
    announcement.value = `Avatar: ${face.description}`
}

const spinner = useSpinner((steps) => {
  const slot = selected.value
  const next = variant.value + steps
  slots.value = slots.value.map((v, i) => (i === slot ? next : v))
  notify({ displayName: displayName.value, variant: next }, true)
})
const dragHandlers = useDragSpin(spinner, reduceMotion)
const active = useInView(rootRef)
const { look, blinkRef } = useLivingEyes(() => coinEl.value, active)
function setCoinRef(node: unknown): void {
  coinEl.value = toElement<HTMLElement>(node)
}

const shownVariant = computed(() => variant.value + spinner.step.value)
const seed = computed(() => avatarSeed(displayName.value, shownVariant.value))
const selectedLabel = computed(() => `Selected avatar: ${createFace(seed.value).description}`)

function shuffle(): void {
  const current = Math.round(spinner.angle.get() / 180)
  const steps = 5 + Math.floor(Math.random() * 4)
  if (reduceMotion.value) {
    spinner.jumpBy(current + steps)
    return
  }
  spinner.spinTo(current + steps, {
    ...SHUFFLE_SPRING,
    velocity: steps * 180 * 1.6,
  })
}

function choose(index: number): void {
  if (index === selected.value)
    return
  if (spinner.spinning.value) {
    spinner.stop()
    spinner.land()
  }
  selected.value = index
  focusIndex.value = index
  notify({ displayName: displayName.value, variant: slots.value[index] ?? 0 }, true)
}

function onSlotKeyDown(e: KeyboardEvent): void {
  const moves: Record<string, number> = {
    ArrowRight: focusIndex.value + 1,
    ArrowDown: focusIndex.value + 1,
    ArrowLeft: focusIndex.value - 1,
    ArrowUp: focusIndex.value - 1,
    Home: 0,
    End: SLOT_COUNT - 1,
  }
  const target = moves[e.key]
  if (target === undefined)
    return
  e.preventDefault()
  const next = (target + SLOT_COUNT) % SLOT_COUNT
  focusIndex.value = next
  slotEls[next]?.focus()
}

function setName(next: string): void {
  if (props.value === undefined)
    internalName.value = next
  notify({ displayName: next, variant: variant.value }, false)
}

const nameOk = computed(() => displayName.value.trim().length >= MIN_NAME)
const bezelRotate = useTransform(spinner.angle, a => `rotate(${round2(a / 15)}deg)`)
const diceRotate = useTransform(spinner.angle, a => `rotate(${round2(a / 4)}deg)`)

function complete(): void {
  emit('complete', {
    displayName: displayName.value.trim(),
    variant: variant.value,
    seed: avatarSeed(displayName.value, variant.value),
  })
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      ref="root"
      :class="cn(
        'mx-auto w-full max-w-[360px] rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
        props.class,
      )"
    >
      <div class="space-y-1">
        <h2 class="font-semibold text-base tracking-tight">
          {{ title }}
        </h2>
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          {{ description }}
        </p>
      </div>

      <LayoutGroup :id="uid">
        <div class="mt-5 flex flex-col items-center">
          <div
            class="relative grid place-items-center"
            :style="{ width: `${BEZEL}px`, height: `${BEZEL}px` }"
          >
            <motion.svg
              tabindex="-1"
              aria-hidden="true"
              class="absolute inset-0 text-zinc-300 dark:text-zinc-700"
              :style="{ transform: bezelRotate }"
              :view-box="`0 0 ${BEZEL} ${BEZEL}`"
            >
              <line
                v-for="t in TICK_LINES"
                :key="t.key"
                stroke="currentColor"
                stroke-linecap="round"
                :stroke-opacity="t.long ? 1 : 0.6"
                :stroke-width="t.long ? 1.5 : 1"
                :x1="t.x1"
                :x2="t.x2"
                :y1="t.y1"
                :y2="t.y2"
              />
            </motion.svg>
            <!-- Fixed index mark the bezel turns under. -->
            <div
              aria-hidden="true"
              class="absolute top-0 left-1/2 h-3 w-0.5 -translate-x-1/2 rounded-full bg-zinc-900 dark:bg-zinc-100"
            />
            <Coin
              :key="selected"
              :angle="spinner.angle"
              :blink-ref="blinkRef"
              :coin-ref="setCoinRef"
              :label="selectedLabel"
              :layout-id="`face-${selected}`"
              :look="look"
              :seed="seed"
              :spinning="spinner.spinning.value"
              @pointercancel="dragHandlers.onPointercancel"
              @pointerdown="dragHandlers.onPointerdown"
              @pointermove="dragHandlers.onPointermove"
              @pointerup="dragHandlers.onPointerup"
            />
          </div>

          <div class="mt-2 flex items-baseline gap-2 text-xs">
            <span class="max-w-[180px] truncate font-medium">
              {{ displayName.trim() || 'Anonymous' }}
            </span>
            <span class="font-mono text-zinc-500 tabular-nums dark:text-zinc-400">
              No. {{ pad3(shownVariant) }}
            </span>
          </div>
        </div>

        <div class="mt-5 flex items-center justify-between gap-3">
          <div
            aria-label="Avatar options"
            class="flex gap-2"
            role="toolbar"
          >
            <button
              v-for="(slotVariant, i) in slots"
              :key="i"
              :ref="(el) => { slotEls[i] = toElement<HTMLButtonElement>(el) }"
              :aria-label="`Option ${i + 1}: ${createFace(avatarSeed(displayName, slotVariant)).description}`"
              :aria-pressed="i === selected"
              class="group/slot relative size-10 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-zinc-100 dark:focus-visible:ring-offset-zinc-950"
              :tabindex="i === focusIndex ? 0 : -1"
              type="button"
              @click="choose(i)"
              @focus="focusIndex = i"
              @keydown="onSlotKeyDown"
            >
              <!-- The socket stays put; the face flies in and out of it. -->
              <span
                aria-hidden="true"
                :class="cn(
                  'absolute inset-0 rounded-full border transition-colors duration-150 ease-out',
                  i === selected
                    ? 'border-zinc-300 border-dashed bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900'
                    : 'border-transparent',
                )"
              />
              <span
                v-if="i === selected"
                aria-hidden="true"
                class="absolute inset-0 m-auto size-1.5 rounded-full bg-zinc-500"
              />
              <motion.span
                v-else
                class="absolute inset-0 overflow-hidden rounded-full ring-1 ring-black/10 ring-inset transition-shadow duration-150 ease-out group-hover/slot:shadow-[0_0_0_2px_rgb(212_212_216)] dark:group-hover/slot:shadow-[0_0_0_2px_rgb(63_63_70)]"
                :layout-id="`face-${i}`"
                :transition="FLY"
              >
                <MorphingFace :seed="avatarSeed(displayName, slotVariant)" />
              </motion.span>
            </button>
          </div>

          <button
            aria-label="Shuffle avatar"
            class="grid size-10 shrink-0 place-items-center rounded-full border border-zinc-200 text-zinc-600 outline-none transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:border-zinc-800 dark:text-zinc-400 dark:focus-visible:ring-zinc-100 dark:focus-visible:ring-offset-zinc-950 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            title="Shuffle"
            type="button"
            @click="shuffle"
          >
            <motion.span
              class="grid place-items-center"
              :style="{ transform: diceRotate }"
            >
              <Dices aria-hidden="true" class="size-4" />
            </motion.span>
          </button>
        </div>
      </LayoutGroup>

      <div class="mt-5 space-y-2">
        <!-- eslint-disable-next-line vue-a11y/label-has-for -- the control's id is bound, which the rule cannot see -->
        <label
          class="block font-medium text-sm"
          :for="`${uid}-display-name`"
        >
          Display name
        </label>
        <input
          :id="`${uid}-display-name`"
          autocomplete="name"
          class="h-10 w-full rounded-lg border border-zinc-200 bg-transparent px-3 text-sm outline-none transition-colors duration-150 ease-out placeholder:text-zinc-500 focus-visible:border-zinc-500 focus-visible:ring-2 focus-visible:ring-zinc-900/10 dark:border-zinc-800 dark:placeholder:text-zinc-400 dark:focus-visible:border-zinc-500 dark:focus-visible:ring-zinc-100/10"
          maxlength="32"
          placeholder="Your name"
          :spellcheck="false"
          type="text"
          :value="displayName"
          @input="setName(($event.target as HTMLInputElement).value)"
        >
      </div>

      <input
        v-if="name"
        :name="name"
        type="hidden"
        :value="avatarSeed(displayName, variant)"
      >

      <button
        class="group/submit mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 font-medium text-sm text-white outline-none transition-colors duration-150 ease-out hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:focus-visible:ring-zinc-100 dark:focus-visible:ring-offset-zinc-950 dark:hover:bg-white"
        :disabled="!nameOk"
        type="button"
        @click="complete"
      >
        {{ submitLabel }}
        <ArrowRight
          aria-hidden="true"
          class="size-4 transition-transform duration-150 ease-out group-hover/submit:translate-x-0.5"
        />
      </button>

      <p aria-live="polite" class="sr-only">
        {{ announcement }}
      </p>
    </div>
  </MotionConfig>
</template>
