<!--
  Inline Alert: an alert that does something about the problem. It lists the failed checks, re-runs them one by one, and turns from red to green when they pass.
  Ported from Kokonut UI's inline-alert (https://kokonutui.com/docs/feedback/inline-alert, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AlertCheck } from '.'
import type { Phase } from './defaults'
import { ChevronDown, Rocket, X } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig } from 'motion-v'
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AlertButton from './AlertButton.vue'
import CheckRow from './CheckRow.vue'
import { defaultChecks, DEPLOY_EASE, DEPLOY_MS, EASE_OUT, ICON_TONE } from './defaults'
import PhaseIcon from './PhaseIcon.vue'

export interface InlineAlertProps {
  checks?: AlertCheck[]
  /** Where the checks ran, shown in the message. */
  target?: string
  /** ms each failed check takes to pass again. */
  retryMs?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<InlineAlertProps>(), {
  checks: () => defaultChecks(),
  target: 'main · 4f2a91c',
  retryMs: 900,
})

const emit = defineEmits<{
  /** Called when the deploy finishes. */
  deploy: []
}>()

function allPass(): boolean {
  return props.checks.every(c => c.ok)
}

const checks = shallowRef<AlertCheck[]>(props.checks)
const running = ref<string | null>(null)
const phase = ref<Phase>(allPass() ? 'passed' : 'failed')
const open = ref(true)
const visible = ref(true)
let timer: number | undefined

onBeforeUnmount(() => window.clearTimeout(timer))

const failed = computed(() => checks.value.filter(c => !c.ok))
const passedShare = computed(() => (checks.value.length - failed.value.length) / checks.value.length)

// Re-run the failed checks one after another; each one passes this time.
function retry(): void {
  phase.value = 'retrying'
  open.value = true
  const queue = failed.value.map(c => c.name)
  const step = (i: number): void => {
    if (i >= queue.length) {
      running.value = null
      phase.value = 'passed'
      return
    }
    running.value = queue[i]!
    timer = window.setTimeout(() => {
      checks.value = checks.value.map(c =>
        c.name === queue[i] ? { ...c, ok: true, detail: undefined } : c,
      )
      step(i + 1)
    }, props.retryMs)
  }
  step(0)
}

function deploy(): void {
  phase.value = 'deploying'
  timer = window.setTimeout(() => {
    phase.value = 'deployed'
    open.value = false
    emit('deploy')
  }, DEPLOY_MS)
}

function reset(): void {
  window.clearTimeout(timer)
  checks.value = props.checks
  running.value = null
  phase.value = allPass() ? 'passed' : 'failed'
  open.value = true
  visible.value = true
}

const copy = computed<Record<Phase, [string, string]>>(() => ({
  failed: [
    'Deploy blocked',
    `${failed.value.length} of ${checks.value.length} checks failed on ${props.target}`,
  ],
  retrying: ['Running checks again', `${failed.value.length} left on ${props.target}`],
  passed: ['Ready to deploy', `All ${checks.value.length} checks passed`],
  deploying: ['Deploying', 'Uploading to production'],
  deployed: ['Deployed', 'Live on production · just now'],
}))
const title = computed(() => copy.value[phase.value][0])
const message = computed(() => copy.value[phase.value][1])
const copyKey = computed(() => `${title.value}${message.value}`)

// Green wipes in as checks pass; it stays put once they all have.
const green = computed(() => {
  if (phase.value === 'retrying')
    return passedShare.value
  return phase.value === 'failed' ? 0 : 1
})
const showChecks = computed(() => phase.value !== 'deployed')
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div v-bind="$attrs" :class="cn('w-full max-w-md', props.class)">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.div
          v-if="visible"
          key="alert"
          :animate="{ opacity: 1, y: 0, scale: 1 }"
          class="relative overflow-hidden rounded-2xl text-zinc-900 dark:text-zinc-50"
          :exit="{
            opacity: 0,
            y: -4,
            scale: 0.98,
            transition: { duration: 0.15 },
          }"
          :initial="{ opacity: 0, y: 6, scale: 0.98 }"
          :role="phase === 'failed' ? 'alert' : 'status'"
          :transition="{ duration: 0.25, ease: EASE_OUT }"
        >
          <div
            aria-hidden="true"
            class="absolute inset-0 rounded-2xl border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40"
          />
          <motion.div
            :animate="{ clipPath: `inset(0% ${(1 - green) * 100}% 0% 0%)` }"
            aria-hidden="true"
            class="absolute inset-0 rounded-2xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40"
            :initial="false"
            :transition="{ duration: 0.6, ease: EASE_OUT }"
          />

          <div class="relative flex gap-3 p-4">
            <span
              :class="cn(
                'relative flex size-7 shrink-0 items-center justify-center rounded-full text-white transition-colors duration-300',
                ICON_TONE[phase],
              )"
            >
              <AnimatePresence :initial="false" mode="popLayout">
                <motion.span
                  :key="phase === 'deploying' ? 'passed' : phase"
                  :animate="{ opacity: 1, scale: 1, filter: 'blur(0px)' }"
                  :exit="{ opacity: 0, scale: 0.8, filter: 'blur(2px)' }"
                  :initial="{ opacity: 0, scale: 0.8, filter: 'blur(2px)' }"
                  :transition="{ duration: 0.2, ease: EASE_OUT }"
                >
                  <PhaseIcon :phase="phase" />
                </motion.span>
              </AnimatePresence>
            </span>

            <div class="min-w-0 flex-1 pt-0.5">
              <div class="flex items-start justify-between gap-3">
                <div aria-live="polite" class="relative min-w-0">
                  <AnimatePresence :initial="false" mode="popLayout">
                    <motion.div
                      :key="copyKey"
                      :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
                      :exit="{ opacity: 0, y: -4, filter: 'blur(2px)' }"
                      :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
                      :transition="{ duration: 0.2, ease: EASE_OUT }"
                    >
                      <p class="font-semibold text-[14.5px] leading-5">
                        {{ title }}
                      </p>
                      <p class="mt-0.5 text-[13px] text-zinc-600 tabular-nums dark:text-zinc-400">
                        {{ message }}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
                <button
                  aria-label="Dismiss"
                  class="-mt-1 -mr-1 flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-500 outline-hidden transition-colors duration-150 hover:bg-black/5 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 active:bg-black/10 dark:text-zinc-400 dark:focus-visible:ring-zinc-400 dark:active:bg-white/20 dark:hover:bg-white/10 dark:hover:text-zinc-100"
                  type="button"
                  @click="visible = false"
                >
                  <X aria-hidden="true" class="size-4" />
                </button>
              </div>

              <AnimatePresence :initial="false">
                <motion.ul
                  v-if="showChecks && open"
                  :animate="{
                    height: 'auto',
                    opacity: 1,
                    transition: {
                      height: { duration: 0.3, ease: EASE_OUT },
                      opacity: { duration: 0.2, delay: 0.08 },
                    },
                  }"
                  class="overflow-hidden"
                  :exit="{
                    height: 0,
                    opacity: 0,
                    transition: {
                      height: { duration: 0.25, ease: EASE_OUT },
                      opacity: { duration: 0.12 },
                    },
                  }"
                  :initial="{ height: 0, opacity: 0 }"
                >
                  <CheckRow
                    v-for="check in checks"
                    :key="check.name"
                    :check="check"
                    :running="running === check.name"
                  />
                </motion.ul>
              </AnimatePresence>

              <AnimatePresence :initial="false">
                <motion.div
                  v-if="phase !== 'deploying' && phase !== 'deployed'"
                  :animate="{ height: 'auto', opacity: 1 }"
                  class="overflow-hidden"
                  :exit="{ height: 0, opacity: 0 }"
                  :initial="{ height: 0, opacity: 0 }"
                  :transition="{ duration: 0.2, ease: EASE_OUT }"
                >
                  <div class="flex items-center gap-2 pt-3">
                    <AlertButton v-if="phase === 'failed'" primary @click="retry">
                      Retry {{ failed.length }} failed
                    </AlertButton>
                    <AlertButton v-if="phase === 'passed'" primary @click="deploy">
                      <Rocket aria-hidden="true" class="size-3.5" />
                      Deploy
                    </AlertButton>
                    <AlertButton :aria-expanded="open" @click="open = !open">
                      {{ open ? 'Hide checks' : 'Show checks' }}
                      <ChevronDown
                        aria-hidden="true"
                        :class="cn('size-3.5 transition-transform duration-200', open && 'rotate-180')"
                      />
                    </AlertButton>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <!-- Deploy progress runs along the bottom edge. -->
          <AnimatePresence>
            <motion.span
              v-if="phase === 'deploying'"
              :animate="{ scaleX: 1 }"
              aria-hidden="true"
              class="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-emerald-500"
              :exit="{ opacity: 0, transition: { duration: 0.3 } }"
              :initial="{ scaleX: 0 }"
              :transition="{
                duration: DEPLOY_MS / 1000,
                ease: DEPLOY_EASE,
              }"
            />
          </AnimatePresence>
        </motion.div>
        <motion.button
          v-else
          key="restore"
          :animate="{ opacity: 1 }"
          class="h-10 w-full rounded-2xl border border-zinc-300 border-dashed text-[13px] text-zinc-500 outline-hidden transition-colors duration-150 hover:text-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:border-zinc-700 dark:text-zinc-400 dark:focus-visible:ring-zinc-400 dark:hover:text-zinc-100"
          :initial="{ opacity: 0 }"
          :transition="{ duration: 0.2, delay: 0.1 }"
          type="button"
          @click="reset"
        >
          Bring the alert back
        </motion.button>
      </AnimatePresence>
    </div>
  </MotionConfig>
</template>
