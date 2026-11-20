<!--
  Switch Button: a light and dark theme toggle whose sun folds into a moon while the new theme spreads from the button as a circle.
  Ported from Kokonut UI's switch-button (https://kokonutui.com/docs/buttons/switch-button, MIT).

  Works on its own: it toggles the `dark` class on <html>. If a theme provider
  owns the theme, pass `theme` and listen for `themeChange`.
  The new theme spreads from the button as a circle (View Transitions API).
  Without that API, or with reduced motion, the theme switches instantly.
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { SwitchButtonSize, Theme } from './switch'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { morph, RAYS, revealFrom, SIZES, snapshot } from './switch'

export interface SwitchButtonProps {
  /** Button size. */
  size?: SwitchButtonSize
  /** Shows "Light" or "Dark" next to the icon. */
  showLabel?: boolean
  /**
   * The applied theme, when a theme provider owns it. Pair it with
   * `themeChange`. Without it the button toggles the `dark` class on <html>
   * itself.
   */
  theme?: Theme
  /** Spreads the new theme from the button as a circle. `false` switches instantly. */
  reveal?: boolean
  /** Disables the button. */
  disabled?: boolean
  /** Native `type` of the button element. */
  type?: 'button' | 'submit' | 'reset'
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SwitchButtonProps>(), {
  size: 'default',
  showLabel: true,
  theme: undefined,
  reveal: true,
  type: 'button',
})

const emit = defineEmits<{
  /** Called with the theme to switch to. */
  themeChange: [theme: Theme]
  /** Native click. Call `preventDefault()` on the event to keep the theme as it is. */
  click: [event: MouseEvent]
}>()

const maskId = `${useId()}-moon`
const iconRef = useTemplateRef<SVGSVGElement>('icon')
const labelRef = useTemplateRef<HTMLSpanElement>('label')
const observed = shallowRef<Theme | null>(null)
let observer: MutationObserver | undefined

// Only for aria-pressed: read the applied theme after mount, so the first
// client render matches the server.
onMounted(() => {
  const root = document.documentElement
  const read = (): void => {
    observed.value = root.classList.contains('dark') ? 'dark' : 'light'
  }
  read()
  observer = new MutationObserver(read)
  observer.observe(root, { attributes: true, attributeFilter: ['class'] })
})

onBeforeUnmount(() => observer?.disconnect())

const current = computed(() => observed.value && (props.theme ?? observed.value))
const sizing = computed(() => SIZES[props.size])
const pressed = computed(() => current.value ? current.value === 'dark' : undefined)
// With the label shown, the name repeats it ("Light theme" / "Dark theme"), so
// no pressed state is needed. Without it, the name is fixed and aria-pressed
// says whether dark is on.
const name = computed(() => props.showLabel && current.value !== 'dark' ? 'Light theme' : 'Dark theme')

function handleClick(e: MouseEvent): void {
  emit('click', e)
  if (e.defaultPrevented)
    return
  const root = document.documentElement
  const from = props.theme ?? (root.classList.contains('dark') ? 'dark' : 'light')
  const next: Theme = from === 'dark' ? 'light' : 'dark'
  const button = e.currentTarget as HTMLElement

  const apply = async (): Promise<void> => {
    const parts = [
      ...(iconRef.value?.querySelectorAll('[data-part]') ?? []),
      ...(labelRef.value?.querySelectorAll('[data-part]') ?? []),
    ]
    const before = snapshot(parts)
    // With a provider the class is also set here, because some providers
    // apply it in an effect: the reveal's snapshot needs it now. The
    // provider then sets the same value.
    root.classList.toggle('dark', next === 'dark')
    root.style.colorScheme = next
    emit('themeChange', next)
    // The reveal's new snapshot is taken once the DOM has updated.
    await nextTick()
    morph(before, next === 'dark')
  }

  if (props.reveal)
    revealFrom(button, apply)
  else
    apply()
}
</script>

<template>
  <button
    :aria-label="name"
    :aria-pressed="showLabel ? undefined : pressed"
    :class="cn(
      'group/switch relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center rounded-lg font-medium',
      'border border-zinc-200 bg-white text-zinc-900 shadow-xs',
      'dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100',
      'hover:border-zinc-300 hover:bg-zinc-50 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/70',
      'active:bg-zinc-100 dark:active:bg-zinc-800',
      'transition-[background-color,border-color] duration-150 ease-out',
      'outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-zinc-500 dark:focus-visible:ring-offset-zinc-950',
      'disabled:pointer-events-none disabled:opacity-50',
      sizing.button,
      !showLabel && cn(sizing.square, 'px-0'),
      props.class,
    )"
    :type="type"
    :disabled="disabled"
    @click="handleClick"
  >
    <svg
      ref="icon"
      aria-hidden="true"
      class="pointer-events-none shrink-0 overflow-visible"
      fill="none"
      :height="sizing.icon"
      viewBox="0 0 24 24"
      :width="sizing.icon"
    >
      <mask :id="maskId">
        <rect fill="white" height="32" width="32" x="-4" y="-4" />
        <circle
          class="translate-x-[10px] -translate-y-[10px] dark:translate-x-0 dark:translate-y-0"
          cx="17"
          cy="7"
          data-part="bite"
          fill="black"
          r="7.5"
        />
      </mask>
      <g :mask="`url(#${maskId})`">
        <circle
          class="origin-[12px_12px] [transform-box:view-box] dark:scale-[1.8]"
          cx="12"
          cy="12"
          data-part="disc"
          fill="currentColor"
          r="4.75"
        />
      </g>
      <g stroke="currentColor" stroke-linecap="round" stroke-width="2">
        <line
          v-for="(ray, index) in RAYS"
          :key="ray.deg"
          class="origin-[12px_12px] [transform-box:view-box] dark:scale-50 dark:opacity-0"
          :data-index="index"
          data-part="ray"
          :x1="ray.from.x"
          :x2="ray.to.x"
          :y1="ray.from.y"
          :y2="ray.to.y"
        />
      </g>
    </svg>
    <span v-if="showLabel" ref="label" aria-hidden="true" class="grid leading-none">
      <span class="col-start-1 row-start-1 dark:opacity-0 dark:blur-[3px]" data-part="label">Light</span>
      <span class="col-start-1 row-start-1 opacity-0 blur-[3px] dark:opacity-100 dark:blur-none" data-part="label">Dark</span>
    </span>
  </button>
</template>
