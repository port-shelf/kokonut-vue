<!--
  Account Menu (ProfileDropdown): an account card that morphs into its own menu, with account switching, status, theme and hold-to-sign-out.
  Ported from Kokonut UI's profile-dropdown (https://kokonutui.com/docs/navigation/profile-dropdown, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Account, AccountStatus, AccountTheme, Page, Phase, ProfileMenuItem, Via } from './profile'
import { ChevronsUpDown } from '@lucide/vue'
import { animate, motion, useMotionTemplate, useMotionValue, useReducedMotion } from 'motion-v'
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AccountsPage from './AccountsPage.vue'
import { SAMPLE_ACCOUNTS, SAMPLE_ITEMS } from './defaults'
import Identity from './Identity.vue'
import MainPage from './MainPage.vue'
import {
  EASE_OUT,
  INSTANT,
  isNavKey,
  menuItems,
  nextTarget,
  PANEL_W,
  RADIUS,
  SPRING,
  viaOf,
} from './profile'

export interface ProfileDropdownProps {
  /** The accounts offered in Switch account. */
  accounts?: Account[]
  /** The id of the account shown first. Defaults to the first account. */
  defaultAccountId?: string
  /** Menu entries between the settings rows and Switch account. */
  items?: ProfileMenuItem[]
  /** Controlled theme. Leave it out to keep the choice in local state. */
  theme?: AccountTheme
  /** The theme chosen at first, when `theme` is not set. */
  defaultTheme?: AccountTheme
  /** Controlled status. Leave it out to keep the choice in local state. */
  status?: AccountStatus
  /** The status chosen at first, when `status` is not set. */
  defaultStatus?: AccountStatus
  /** How long Sign out must be held before it fires, in ms. */
  holdDuration?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ProfileDropdownProps>(), {
  accounts: () => SAMPLE_ACCOUNTS,
  defaultAccountId: undefined,
  items: () => SAMPLE_ITEMS,
  theme: undefined,
  defaultTheme: 'system',
  status: undefined,
  defaultStatus: 'online',
  holdDuration: 1200,
})

const emit = defineEmits<{
  /** Called with the account that was picked in Switch account. */
  'accountChange': [account: Account]
  /** Called when Add account is chosen. */
  'addAccount': []
  /** Called with the theme whenever one is picked. */
  'themeChange': [theme: AccountTheme]
  /** Same as `themeChange`, so `v-model:theme` works. */
  'update:theme': [theme: AccountTheme]
  /** Called with the status whenever one is picked. */
  'statusChange': [status: AccountStatus]
  /** Same as `statusChange`, so `v-model:status` works. */
  'update:status': [status: AccountStatus]
  /** Called once Sign out has been held for `holdDuration` ms. */
  'signOut': []
}>()

const uid = useId()
const reducedState = useReducedMotion()
const reduced = computed(() => reducedState.value === true)
const phase = ref<Phase>('closed')
const instant = ref(false)
const page = ref<Page>('main')
const openSeq = ref(0)
const accountId = ref(props.defaultAccountId ?? props.accounts[0]?.id)
const localTheme = ref<AccountTheme>(props.defaultTheme)
const localStatus = ref<AccountStatus>(props.defaultStatus)
const theme = computed(() => props.theme ?? localTheme.value)
const status = computed(() => props.status ?? localStatus.value)

function setTheme(next: AccountTheme): void {
  localTheme.value = next
  emit('themeChange', next)
  emit('update:theme', next)
}

function setStatus(next: AccountStatus): void {
  localStatus.value = next
  emit('statusChange', next)
  emit('update:status', next)
}

const wrapperRef = useTemplateRef<HTMLDivElement>('wrapper')
const triggerRef = useTemplateRef<HTMLButtonElement>('trigger')
const mainRef = useTemplateRef<HTMLDivElement>('main')
const accountsRef = useTemplateRef<HTMLDivElement>('accounts')
let openIntent: { focus: 'first' | 'last' | 'menu', resume: boolean } = { focus: 'menu', resume: false }
let pageFocus: 'first' | 'switch' | null = null
let closeSeq = 0
let targetH = 0

// The panel's visible box. The two surface layers (border and fill) and the
// content all clip to it, so the menu grows out of the trigger's own
// rectangle without any layout work per frame.
const w = useMotionValue(0)
const h = useMotionValue(0)
const pageX = useMotionValue(0)
const bodyOpacity = useMotionValue(1)
const outerClip = useMotionTemplate`inset(0px 0px calc(100% - ${h}px) calc(100% - ${w}px) round ${RADIUS}px)`
const innerClip = useMotionTemplate`inset(1px 1px calc(100% - ${h}px + 1px) calc(100% - ${w}px + 1px) round ${RADIUS - 1}px)`
const pageTransform = useMotionTemplate`translate3d(${pageX}px, 0, 0)`

const account = computed<Account>(() =>
  props.accounts.find(entry => entry.id === accountId.value)
  ?? props.accounts[0]
  ?? { id: 'guest', name: 'Guest', email: '' },
)
const tone = computed(() => Math.max(0, props.accounts.indexOf(account.value)))
const sharedTransition = computed(() => (instant.value ? INSTANT : SPRING))
const sharedInPanel = computed(() => phase.value === 'open')
const menuId = `${uid}-menu`

function pageEl(target: Page): HTMLElement | null {
  return target === 'main' ? mainRef.value : accountsRef.value
}

function openMenu(via: Via, focus: 'first' | 'last' | 'menu'): void {
  if (phase.value === 'open') {
    return
  }
  openIntent = { focus, resume: phase.value === 'closing' }
  closeSeq += 1
  instant.value = via === 'keyboard' || reduced.value
  page.value = 'main'
  phase.value = 'open'
  openSeq.value += 1
}

function closeMenu(via: Via, returnFocus: boolean): void {
  if (phase.value !== 'open') {
    return
  }
  const trigger = triggerRef.value
  if (returnFocus) {
    trigger?.focus({ preventScroll: true })
  }
  if (via === 'keyboard' || reduced.value || !trigger) {
    instant.value = true
    phase.value = 'closed'
    return
  }
  instant.value = false
  phase.value = 'closing'
  closeSeq += 1
  const seq = closeSeq
  animate(bodyOpacity, 0, { duration: 0.12, ease: EASE_OUT })
  animate(w, trigger.offsetWidth, SPRING)
  animate(h, trigger.offsetHeight, SPRING).then(() => {
    if (closeSeq === seq) {
      phase.value = 'closed'
    }
  })
}

function goTo(target: Page): void {
  pageFocus = target === 'accounts' ? 'first' : 'switch'
  page.value = target
}

function select(event: MouseEvent, run?: () => void): void {
  run?.()
  closeMenu(viaOf(event), true)
}

function pickAccount(entry: Account): void {
  if (entry.id !== account.value.id) {
    accountId.value = entry.id
    emit('accountChange', entry)
  }
  goTo('main')
}

function signOut(via: Via): void {
  emit('signOut')
  closeMenu(via, true)
}

// Opening: size the clip to the trigger, then spring it out to the menu.
// A keyboard open skips straight to the end.
function onOpen(): void {
  const trigger = triggerRef.value
  const main = mainRef.value
  if (openSeq.value === 0 || phase.value !== 'open' || !trigger || !main) {
    return
  }
  pageX.jump(0)
  targetH = main.offsetHeight
  if (instant.value) {
    w.jump(PANEL_W)
    h.jump(targetH)
    bodyOpacity.jump(1)
  }
  else {
    if (!openIntent.resume) {
      w.jump(trigger.offsetWidth)
      h.jump(trigger.offsetHeight)
      bodyOpacity.jump(0)
    }
    animate(w, PANEL_W, SPRING)
    animate(h, targetH, SPRING)
    animate(bodyOpacity, 1, { duration: 0.2, delay: 0.05, ease: EASE_OUT })
  }
  const list = menuItems(main)
  const targets = {
    first: list[0],
    last: list.at(-1),
    menu: main.querySelector<HTMLElement>('[role=menu]'),
  }
  targets[openIntent.focus]?.focus({ preventScroll: true })
}

// Switching pages: push sideways and spring the height to the new page.
function onPage(): void {
  const el = pageEl(page.value)
  if (phase.value !== 'open' || !el) {
    return
  }
  const x = page.value === 'main' ? 0 : -PANEL_W
  targetH = el.offsetHeight
  if (reduced.value) {
    pageX.jump(x)
    h.jump(targetH)
  }
  else {
    animate(pageX, x, SPRING)
    animate(h, targetH, SPRING)
  }
  const intent = pageFocus
  pageFocus = null
  if (intent === 'first') {
    const list = menuItems(el)
    const checked = list.find(item => item.getAttribute('aria-checked') === 'true')
    const target = checked ?? list[0]
    target?.focus({ preventScroll: true })
  }
  else if (intent === 'switch') {
    el.querySelector<HTMLElement>('[data-switch]')?.focus({
      preventScroll: true,
    })
  }
}

// One watcher, so the opening always runs before the page switch.
// React's layout effect runs once the panel's motion elements have mounted;
// a Vue post watcher runs before their mounted hooks, so a value jumped
// there (the body opacity of an instant open) would never reach them.
watch([openSeq, page], async ([seq, now], [prevSeq, prevPage]) => {
  await nextTick()
  if (seq !== prevSeq) {
    onOpen()
  }
  if (now !== prevPage) {
    onPage()
  }
}, { flush: 'post' })

// Keep the height in step if a page's content changes size while open.
watch([phase, page], (_now, _prev, onCleanup) => {
  if (phase.value !== 'open') {
    return
  }
  const observer = new ResizeObserver(() => {
    const el = pageEl(page.value)
    if (!el || phase.value !== 'open') {
      return
    }
    const next = el.offsetHeight
    if (Math.abs(next - targetH) < 0.5) {
      return
    }
    targetH = next
    animate(h, next, reduced.value ? INSTANT : SPRING)
  })
  for (const el of [mainRef.value, accountsRef.value]) {
    if (el) {
      observer.observe(el)
    }
  }
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

// A press anywhere outside closes, with the morph.
watch(phase, (now, _prev, onCleanup) => {
  if (now !== 'open') {
    return
  }
  const onDown = (event: PointerEvent): void => {
    if (!wrapperRef.value?.contains(event.target as Node)) {
      closeMenu('pointer', false)
    }
  }
  document.addEventListener('pointerdown', onDown, true)
  onCleanup(() => document.removeEventListener('pointerdown', onDown, true))
}, { flush: 'post' })

function onPanelKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' || event.key === 'Tab') {
    event.preventDefault()
    closeMenu('keyboard', true)
    return
  }
  if (page.value === 'accounts' && event.key === 'Backspace') {
    event.preventDefault()
    goTo('main')
    return
  }
  if (!isNavKey(event.key)) {
    return
  }
  event.preventDefault()
  const active = document.activeElement
  const target = nextTarget(menuItems(pageEl(page.value)), active, event.key)
  if (target) {
    target.focus({ preventScroll: true })
  }
  else if (page.value === 'accounts' && event.key === 'ArrowLeft') {
    goTo('main')
  }
  else if (
    event.key === 'ArrowRight'
    && active instanceof HTMLElement
    && active.dataset.switch !== undefined
  ) {
    goTo('accounts')
  }
}

// Hovering an item focuses it, so pointer and keyboard share one highlight.
function onPanelPointerMove(event: PointerEvent): void {
  if (event.pointerType !== 'mouse') {
    return
  }
  const item = (event.target as HTMLElement).closest<HTMLElement>('[data-menu-item]')
  if (item && document.activeElement !== item) {
    item.focus({ preventScroll: true })
  }
}

function onTriggerClick(event: MouseEvent): void {
  const via = viaOf(event)
  openMenu(via, via === 'keyboard' ? 'first' : 'menu')
}

function onTriggerKeyDown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    openMenu('keyboard', event.key === 'ArrowDown' ? 'first' : 'last')
  }
}
</script>

<template>
  <div
    ref="wrapper"
    :class="cn(
      'relative isolate inline-block',
      phase !== 'closed' && 'z-50',
      props.class,
    )"
  >
    <button
      ref="trigger"
      :aria-controls="sharedInPanel ? menuId : undefined"
      :aria-expanded="sharedInPanel"
      aria-haspopup="menu"
      class="flex w-60 items-center gap-2.5 rounded-2xl border border-zinc-200 bg-white p-2 pr-3 text-left outline-none transition-colors duration-150 hover:border-zinc-300 hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:border-zinc-800 dark:bg-zinc-900 dark:focus-visible:ring-zinc-500 dark:focus-visible:ring-offset-zinc-950 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/60"
      type="button"
      @click="onTriggerClick"
      @keydown="onTriggerKeyDown"
    >
      <span class="min-w-0 flex-1">
        <Identity
          :account="account"
          :shared="!sharedInPanel"
          :stacked="false"
          :status="status"
          :tone="tone"
          :transition="sharedTransition"
          :uid="uid"
        />
      </span>
      <ChevronsUpDown
        aria-hidden="true"
        :class="cn(
          'size-4 shrink-0 text-zinc-400 transition-opacity duration-150 dark:text-zinc-500',
          phase !== 'closed' && 'opacity-0',
        )"
      />
    </button>

    <div
      v-if="phase !== 'closed'"
      class="pointer-events-none absolute top-0 right-0 z-10"
      :style="{ width: `${PANEL_W}px` }"
    >
      <div
        aria-hidden="true"
        class="absolute inset-0 [filter:drop-shadow(0_12px_24px_rgb(0_0_0/0.08))_drop-shadow(0_2px_4px_rgb(0_0_0/0.04))] dark:[filter:drop-shadow(0_12px_28px_rgb(0_0_0/0.5))]"
      >
        <motion.div
          class="absolute inset-0 bg-zinc-200 dark:bg-zinc-800"
          :style="{ clipPath: outerClip }"
        />
        <motion.div
          class="absolute inset-0 bg-white dark:bg-zinc-900"
          :style="{ clipPath: innerClip }"
        />
      </div>
      <motion.div
        :class="cn('relative', sharedInPanel && 'pointer-events-auto')"
        :style="{ clipPath: innerClip }"
        @keydown="onPanelKeyDown"
        @pointermove="onPanelPointerMove"
      >
        <motion.div
          class="flex w-max items-start"
          :style="{ transform: pageTransform }"
        >
          <div
            ref="main"
            :class="cn(
              'shrink-0 p-1.5 transition-opacity duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
              page !== 'main' && 'opacity-0',
            )"
            :inert="page !== 'main' ? true : undefined"
            :style="{ width: `${PANEL_W}px` }"
          >
            <MainPage
              :account="account"
              :accounts="accounts"
              :hold-duration="holdDuration"
              :items="items"
              :menu-id="menuId"
              :opacity="bodyOpacity"
              :reduced="reduced"
              :shared="sharedInPanel"
              :status="status"
              :switching="page === 'accounts'"
              :theme="theme"
              :tone="tone"
              :transition="sharedTransition"
              :uid="uid"
              @select="select"
              @sign-out="signOut"
              @status-change="setStatus"
              @switch="goTo('accounts')"
              @theme-change="setTheme"
            />
          </div>

          <div
            ref="accounts"
            :class="cn(
              'shrink-0 p-1.5 transition-opacity duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
              page !== 'accounts' && 'opacity-0',
            )"
            :inert="page !== 'accounts' ? true : undefined"
            :style="{ width: `${PANEL_W}px` }"
          >
            <AccountsPage
              :account="account"
              :accounts="accounts"
              :opacity="bodyOpacity"
              :status="status"
              @add="select($event, () => emit('addAccount'))"
              @back="goTo('main')"
              @pick="pickAccount"
            />
          </div>
        </motion.div>
      </motion.div>
    </div>
  </div>
</template>
