<!--
  File Upload: a multi-file upload queue with per-file progress, retry and cancel.
  Ported from Kokonut UI's file-upload (https://kokonutui.com/docs/inputs/file-upload, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { FileError, UploadHelpers } from '.'
import type { QueueItem } from './upload'
import { RotateCw, Upload, X } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import DoneCheck from './DoneCheck.vue'
import {
  buildItems,
  clampProgress,
  CONCURRENCY,
  countDraggedFiles,
  DEFAULT_MAX_FILE_SIZE,
  describeAcceptedTypes,
  EASE_OUT,
  extensionOf,
  formatBytes,
  ICON_BUTTON,
  isFileDrag,
  matchesAcceptedType,
  simulateUpload,
  statusLine,
  summarize,
  zoneCopy,
} from './upload'

export interface FileUploadProps {
  /**
   * Uploads one file. Called once per file, a few at a time. Resolve to mark
   * the row done, reject to show the error with a Retry button. When omitted,
   * uploads are simulated over `uploadDelay`.
   */
  onUpload?: (file: File, helpers: UploadHelpers) => Promise<void>
  /** MIME types ("image/png"), wildcards ("image/*") or extensions (".pdf"). */
  acceptedFileTypes?: string[]
  /** Maximum size of each file in bytes. Defaults to 5 MB. */
  maxFileSize?: number
  /** Accept several files at once. Defaults to true. */
  multiple?: boolean
  /** Maximum number of files in the list. Defaults to 5. */
  maxFiles?: number
  /** Simulated upload duration per file in ms, used without `onUpload`. */
  uploadDelay?: number
  /** Simulated uploads only: the first attempt of every third file fails. */
  simulateFailure?: boolean
  /** Extra validation for each file. Return an error to reject it, or null to accept it. */
  validateFile?: (file: File) => FileError | null
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<FileUploadProps>(), {
  onUpload: undefined,
  acceptedFileTypes: () => [],
  maxFileSize: DEFAULT_MAX_FILE_SIZE,
  multiple: true,
  maxFiles: 5,
  uploadDelay: 2000,
  simulateFailure: false,
  validateFile: undefined,
})

const emit = defineEmits<{
  /** Called after a file finished uploading. */
  uploadSuccess: [file: File]
  /** Called for validation errors and failed uploads. */
  uploadError: [error: FileError, file: File]
  /** Called with every uploaded file once nothing is queued or in flight. */
  complete: [files: File[]]
  /** Called when a row is removed (cancelling its upload if needed). */
  fileRemove: [file: File]
}>()

const items = shallowRef<QueueItem[]>([])
const notice = ref<string | null>(null)
const windowDrag = ref(false)
const overZone = ref(0)
const reduceMotion = useReducedMotion()
const baseId = useId()
const hintId = `${baseId}-hint`
const inputRef = useTemplateRef<HTMLInputElement>('input')
const zoneRef = useTemplateRef<HTMLButtonElement>('zone')
let nextIndex = 0
const controllers = new Map<string, AbortController>()
const previewUrls = new Map<string, string>()
let wasBusy = false

const limit = computed(() => (props.multiple ? Math.max(1, props.maxFiles) : 1))
const counted = computed(() => items.value.filter(item => item.status !== 'rejected').length)
const isFull = computed(() => counted.value >= limit.value)

function updateItem(id: string, patch: Partial<QueueItem>): void {
  items.value = items.value.map(item => (item.id === id ? { ...item, ...patch } : item))
}

function runUpload(item: QueueItem): void {
  const controller = new AbortController()
  controllers.set(item.id, controller)
  const { signal } = controller

  const onProgress = (percent: number): void => {
    if (!signal.aborted)
      updateItem(item.id, { progress: clampProgress(percent) })
  }
  const succeed = (): void => {
    if (signal.aborted)
      return
    controllers.delete(item.id)
    updateItem(item.id, { status: 'done', progress: 100 })
    emit('uploadSuccess', item.file)
  }
  const fail = (reason: unknown): void => {
    if (signal.aborted)
      return
    controllers.delete(item.id)
    const error = {
      message:
        reason instanceof Error && reason.message
          ? reason.message
          : 'Upload failed',
      code: 'UPLOAD_FAILED',
    }
    updateItem(item.id, { status: 'error', error })
    emit('uploadError', error, item.file)
  }

  const upload = props.onUpload
  if (upload) {
    Promise.resolve()
      .then(async () => upload(item.file, { onProgress, signal }))
      .then(succeed, fail)
    return
  }
  const shouldFail = props.simulateFailure && item.attempts === 1 && item.index % 3 === 1
  simulateUpload({ onProgress, signal }, props.uploadDelay, shouldFail).then(
    succeed,
    fail,
  )
}

// Scheduler: keep up to CONCURRENCY uploads in flight.
watch(items, (list) => {
  const active = list.filter(item => item.status === 'uploading').length
  const toStart = list
    .filter(item => item.status === 'queued')
    .slice(0, Math.max(0, CONCURRENCY - active))
    .filter(item => !controllers.has(item.id))
    .map(item => ({ ...item, attempts: item.attempts + 1 }))
  if (!toStart.length)
    return
  const started = new Map(toStart.map(item => [item.id, item]))
  items.value = list.map((item) => {
    const next = started.get(item.id)
    return next ? { ...next, status: 'uploading' as const, progress: 0 } : item
  })
  for (const item of toStart)
    runUpload(item)
}, { flush: 'post' })

// Settle: report once nothing is queued or in flight.
watch(items, (list) => {
  const busy = list.some(
    item => item.status === 'queued' || item.status === 'uploading',
  )
  // Cancelling everything clears the list; that is not a completion.
  if (wasBusy && !busy && list.length > 0) {
    emit(
      'complete',
      list.filter(item => item.status === 'done').map(item => item.file),
    )
  }
  wasBusy = busy
}, { flush: 'post' })

let stopWindowDrag: (() => void) | undefined

// A file dragged anywhere over the window wakes the drop zone, and a drop
// that misses it does not make the browser navigate away to the file.
onMounted(() => {
  let depth = 0
  const onEnter = (e: DragEvent): void => {
    if (!isFileDrag(e))
      return
    depth += 1
    windowDrag.value = true
  }
  const onLeave = (e: DragEvent): void => {
    if (!isFileDrag(e))
      return
    depth = Math.max(0, depth - 1)
    if (depth === 0)
      windowDrag.value = false
  }
  const onOver = (e: DragEvent): void => {
    if (isFileDrag(e))
      e.preventDefault()
  }
  const onEnd = (e: DragEvent): void => {
    if (isFileDrag(e))
      e.preventDefault()
    depth = 0
    windowDrag.value = false
    overZone.value = 0
  }
  window.addEventListener('dragenter', onEnter)
  window.addEventListener('dragleave', onLeave)
  window.addEventListener('dragover', onOver)
  window.addEventListener('drop', onEnd)
  window.addEventListener('dragend', onEnd)
  stopWindowDrag = () => {
    window.removeEventListener('dragenter', onEnter)
    window.removeEventListener('dragleave', onLeave)
    window.removeEventListener('dragover', onOver)
    window.removeEventListener('drop', onEnd)
    window.removeEventListener('dragend', onEnd)
  }
})

// Abort uploads and free previews on unmount.
onBeforeUnmount(() => {
  stopWindowDrag?.()
  for (const controller of controllers.values())
    controller.abort()
  controllers.clear()
  for (const url of previewUrls.values())
    URL.revokeObjectURL(url)
  previewUrls.clear()
})

function validate(file: File): FileError | null {
  if (
    props.acceptedFileTypes.length
    && !props.acceptedFileTypes.some(type => matchesAcceptedType(file, type))
  ) {
    return {
      message: `Not ${describeAcceptedTypes(props.acceptedFileTypes)}`,
      code: 'INVALID_FILE_TYPE',
    }
  }
  if (file.size > props.maxFileSize) {
    return {
      message: `Larger than ${formatBytes(props.maxFileSize)}`,
      code: 'FILE_TOO_LARGE',
    }
  }
  return props.validateFile?.(file) ?? null
}

function addFiles(fileList: FileList | File[] | null): void {
  const files = Array.from(fileList ?? [])
  if (!files.length)
    return
  const { added, skipped } = buildItems(files, {
    room: Math.max(0, limit.value - counted.value),
    validate,
    nextId: () => {
      const index = nextIndex
      nextIndex += 1
      return { id: `${baseId}-${index}`, index }
    },
  })
  for (const item of added) {
    if (item.previewUrl)
      previewUrls.set(item.id, item.previewUrl)
    if (item.error)
      emit('uploadError', item.error, item.file)
  }
  notice.value = skipped
    ? `${skipped} ${skipped === 1 ? 'file was' : 'files were'} not added. The limit is ${limit.value}.`
    : null
  if (added.length)
    items.value = [...items.value, ...added]
}

function removeItem(id: string): void {
  controllers.get(id)?.abort()
  controllers.delete(id)
  const url = previewUrls.get(id)
  if (url) {
    URL.revokeObjectURL(url)
    previewUrls.delete(id)
  }
  const item = items.value.find(i => i.id === id)
  items.value = items.value.filter(i => i.id !== id)
  notice.value = null
  if (item)
    emit('fileRemove', item.file)
}

// The clicked button leaves with its row, so focus returns to the drop
// zone instead of falling back to the page.
function removeAndRefocus(id: string): void {
  removeItem(id)
  zoneRef.value?.focus({ preventScroll: true })
}

function clearAll(): void {
  for (const item of items.value)
    removeItem(item.id)
  zoneRef.value?.focus({ preventScroll: true })
}

function retryItem(id: string): void {
  updateItem(id, { status: 'queued', progress: 0, error: undefined })
}

function openPicker(): void {
  if (!isFull.value)
    inputRef.value?.click()
}

function handleInputChange(e: Event): void {
  const input = e.target as HTMLInputElement
  addFiles(input.files)
  input.value = ''
}

function handleZoneDrag(e: DragEvent): void {
  if (!isFileDrag(e) || !e.dataTransfer)
    return
  e.preventDefault()
  e.dataTransfer.dropEffect = isFull.value ? 'none' : 'copy'
  overZone.value = Math.max(1, countDraggedFiles(e.dataTransfer))
}

function handleZoneLeave(e: DragEvent): void {
  if (
    e.relatedTarget instanceof Node
    && (e.currentTarget as Node).contains(e.relatedTarget)
  ) {
    return
  }
  overZone.value = 0
}

function handleZoneDrop(e: DragEvent): void {
  e.preventDefault()
  overZone.value = 0
  windowDrag.value = false
  if (!isFull.value)
    addFiles(e.dataTransfer?.files ?? null)
}

function handlePaste(e: ClipboardEvent): void {
  if (e.clipboardData?.files.length) {
    e.preventDefault()
    addFiles(e.clipboardData.files)
  }
}

const summary = computed(() => summarize(items.value))
const copy = computed(() => zoneCopy({
  isFull: isFull.value,
  overZone: overZone.value,
  windowDrag: windowDrag.value,
  multiple: props.multiple,
  limit: limit.value,
  maxFileSize: props.maxFileSize,
  acceptedFileTypes: props.acceptedFileTypes,
}))

const armed = computed(() => windowDrag.value && !isFull.value)
const over = computed(() => overZone.value > 0 && !isFull.value)

const rowTransition = computed(() => ({
  height: reduceMotion.value
    ? { duration: 0 }
    : { type: 'spring' as const, duration: 0.35, bounce: 0 },
  opacity: {
    duration: 0.2,
    ease: EASE_OUT,
    delay: reduceMotion.value ? 0 : 0.05,
  },
}))
const rowExit = computed(() => ({
  height: 0,
  opacity: 0,
  transition: {
    height: { duration: reduceMotion.value ? 0 : 0.2, ease: EASE_OUT },
    opacity: { duration: 0.12, ease: EASE_OUT },
  },
}))
const footerTransition = computed(() => ({
  duration: reduceMotion.value ? 0 : 0.2,
  ease: EASE_OUT,
}))

function isFailed(item: QueueItem): boolean {
  return item.status === 'error' || item.status === 'rejected'
}

function isInFlight(item: QueueItem): boolean {
  return item.status === 'uploading' || item.status === 'queued'
}
</script>

<template>
  <div
    :class="cn(
      'mx-auto w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-2 shadow-xs dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <button
      ref="zone"
      :aria-describedby="hintId"
      :aria-disabled="isFull || undefined"
      :class="cn(
        'group/zone flex w-full flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-6 text-center outline-none transition-colors duration-150 ease-out',
        'focus-visible:border-zinc-400 focus-visible:ring-2 focus-visible:ring-zinc-900/10 dark:focus-visible:border-zinc-500 dark:focus-visible:ring-white/15',
        isFull
          ? 'cursor-not-allowed border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/30'
          : 'cursor-pointer border-zinc-300 bg-zinc-50/60 hover:border-zinc-400 hover:bg-zinc-50 active:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900/40 dark:active:bg-zinc-900 dark:hover:border-zinc-600 dark:hover:bg-zinc-900/70',
        armed
          && 'border-zinc-500 bg-zinc-50 dark:border-zinc-500 dark:bg-zinc-900/70',
        over
          && 'border-zinc-900 border-solid bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-900',
      )"
      type="button"
      @click="openPicker"
      @dragenter="handleZoneDrag"
      @dragleave="handleZoneLeave"
      @dragover="handleZoneDrag"
      @drop="handleZoneDrop"
      @paste="handlePaste"
    >
      <span
        aria-hidden="true"
        :class="cn(
          'flex size-9 items-center justify-center rounded-lg border bg-white shadow-xs transition-colors duration-150 dark:bg-zinc-950',
          armed || over
            ? 'border-zinc-300 text-zinc-900 dark:border-zinc-600 dark:text-zinc-100'
            : 'border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400',
        )"
      >
        <Upload
          :class="cn(
            'size-4 transition-[translate] duration-200 ease-out',
            (armed || over) && 'motion-safe:-translate-y-0.5',
          )"
        />
      </span>
      <span class="flex flex-col gap-1">
        <span
          :class="cn(
            'font-medium text-sm transition-colors duration-150',
            isFull
              ? 'text-zinc-500 dark:text-zinc-400'
              : 'text-zinc-900 dark:text-zinc-100',
          )"
        >{{ copy.title }}<span v-if="copy.showBrowse" class="underline decoration-zinc-300 underline-offset-[3px] transition-colors duration-150 group-hover/zone:decoration-zinc-900 dark:decoration-zinc-600 dark:group-hover/zone:decoration-zinc-100">browse</span></span>
        <span
          :id="hintId"
          :class="cn(
            'text-xs text-zinc-500 tabular-nums dark:text-zinc-400',
            'group-active/zone:text-zinc-600 dark:group-active/zone:text-zinc-400',
            over && 'text-zinc-600 dark:text-zinc-400',
          )"
        >
          {{ copy.hint }}
        </span>
      </span>
    </button>

    <!-- eslint-disable-next-line vue-a11y/form-control-has-label -- hidden input, opened by the drop zone button -->
    <input
      ref="input"
      :accept="acceptedFileTypes.join(',') || undefined"
      class="hidden"
      :multiple="multiple"
      tabindex="-1"
      type="file"
      @change="handleInputChange"
    >

    <p
      v-if="notice"
      class="mt-2 px-1 text-red-600 text-xs dark:text-red-400"
      role="alert"
    >
      {{ notice }}
    </p>

    <ul aria-label="Files" class="mt-1 px-1">
      <AnimatePresence :initial="false">
        <motion.li
          v-for="item in items"
          :key="item.id"
          :animate="{ height: 'auto', opacity: 1 }"
          class="overflow-hidden"
          :exit="rowExit"
          :initial="{ height: 0, opacity: 0 }"
          :transition="rowTransition"
        >
          <div class="group/row relative flex items-center gap-3 px-1 py-2.5">
            <span
              v-if="item.previewUrl"
              aria-hidden="true"
              class="size-9 shrink-0 rounded-md bg-center bg-cover bg-zinc-100 ring-1 ring-black/5 ring-inset dark:bg-zinc-800 dark:ring-white/10"
              :style="{ backgroundImage: `url(&quot;${item.previewUrl}&quot;)` }"
            />
            <span
              v-else
              aria-hidden="true"
              class="flex size-9 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 font-medium font-mono text-[9px] text-zinc-500 tracking-wide dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
            >
              {{ extensionOf(item.file.name) }}
            </span>

            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-[13px] text-zinc-900 leading-5 dark:text-zinc-100">
                {{ item.file.name }}
              </p>
              <p
                :class="cn(
                  'truncate text-xs tabular-nums leading-4',
                  isFailed(item)
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-zinc-500 dark:text-zinc-400',
                )"
              >
                <span class="text-zinc-500 dark:text-zinc-400">{{ formatBytes(item.file.size) }}</span>
                <span
                  aria-hidden="true"
                  class="px-1 text-zinc-300 dark:text-zinc-600"
                >·</span>{{ statusLine(item) }}
              </p>
            </div>

            <div class="flex shrink-0 items-center gap-1">
              <span v-if="item.status === 'done'" class="flex size-7 items-center justify-center">
                <DoneCheck :reduce-motion="!!reduceMotion" />
              </span>
              <button
                v-if="item.status === 'error'"
                :aria-label="`Retry ${item.file.name}`"
                :class="cn(ICON_BUTTON, 'w-auto gap-1 px-2 text-xs')"
                type="button"
                @click="retryItem(item.id)"
              >
                <RotateCw aria-hidden="true" class="size-3" />
                Retry
              </button>
              <button
                :aria-label="isInFlight(item) ? `Cancel ${item.file.name}` : `Remove ${item.file.name}`"
                :class="ICON_BUTTON"
                type="button"
                @click="removeAndRefocus(item.id)"
              >
                <X aria-hidden="true" class="size-3.5" />
              </button>
            </div>

            <!-- The row's hairline divider doubles as its progress bar. -->
            <div class="absolute inset-x-1 bottom-0 h-px bg-zinc-100 dark:bg-zinc-800/80">
              <div
                :aria-label="`Uploading ${item.file.name}`"
                aria-valuemax="100"
                aria-valuemin="0"
                :aria-valuenow="Math.round(item.progress)"
                :class="cn(
                  'h-full origin-left transition-[transform,opacity,background-color] duration-200 ease-linear',
                  // A retry starts from zero at once instead of rewinding.
                  item.progress === 0 && 'transition-none',
                  item.status === 'done'
                    && 'bg-emerald-500 opacity-0 delay-300 duration-300 ease-out dark:bg-emerald-400',
                  isFailed(item) && 'bg-red-500 dark:bg-red-400',
                  isInFlight(item) && 'bg-zinc-900 dark:bg-zinc-100',
                )"
                role="progressbar"
                :style="{ transform: `scaleX(${item.progress / 100})` }"
              />
            </div>
          </div>
        </motion.li>
      </AnimatePresence>
    </ul>

    <AnimatePresence :initial="false">
      <motion.div
        v-if="items.length > 0"
        key="footer"
        :animate="{ height: 'auto', opacity: 1 }"
        class="overflow-hidden"
        :exit="{ height: 0, opacity: 0 }"
        :initial="{ height: 0, opacity: 0 }"
        :transition="footerTransition"
      >
        <div class="flex items-center justify-between px-2 pt-2 pb-0.5">
          <!-- eslint-disable-next-line vue-a11y/form-control-has-label -- <output> is a live region here, not a form control -->
          <output
            aria-live="polite"
            class="text-xs text-zinc-500 tabular-nums dark:text-zinc-400"
          >
            <span class="text-zinc-900 dark:text-zinc-100">{{ summary.done }}</span> of {{ items.length }} uploaded<span v-if="summary.failed > 0" class="text-red-600 dark:text-red-400">{{ ` · ${summary.failed} failed` }}</span>
          </output>
          <button
            class="-mr-1 rounded-md px-1.5 py-1 text-xs text-zinc-500 outline-none transition-colors duration-150 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 active:text-zinc-600 dark:text-zinc-400 dark:active:text-zinc-300 dark:focus-visible:ring-white/25 dark:hover:text-zinc-100"
            type="button"
            @click="clearAll"
          >
            {{ summary.busy ? 'Cancel all' : 'Clear' }}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  </div>
</template>
