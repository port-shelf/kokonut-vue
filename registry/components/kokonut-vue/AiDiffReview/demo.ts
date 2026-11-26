import type { ComputedRef, Ref } from 'vue'
import type { FileChange } from '.'
import { computed, ref, watchEffect } from 'vue'
import { DEMO_LINE_MS, DEMO_START_MS, takeLines } from './utils'

export const DEMO_FILES: FileChange[] = [
  {
    path: 'lib/validate.ts',
    created: true,
    hunks: [
      {
        start: 1,
        lines: [
          {
            type: 'add',
            text: 'const POSTCODE = /^[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2}$/i;',
          },
          { type: 'add', text: '' },
          { type: 'add', text: 'export function isPostcode(value: string) {' },
          { type: 'add', text: '  return POSTCODE.test(value.trim());' },
          { type: 'add', text: '}' },
        ],
      },
    ],
  },
  {
    path: 'app/checkout/form.tsx',
    hunks: [
      {
        start: 18,
        lines: [
          { type: 'context', text: '  const onSubmit = (data: Address) => {' },
          { type: 'remove', text: '    if (!data.postcode) {' },
          { type: 'remove', text: '      return setError("Required");' },
          { type: 'add', text: '    if (!isPostcode(data.postcode)) {' },
          {
            type: 'add',
            text: '      return setError("Enter a valid postcode");',
          },
          { type: 'context', text: '    }' },
          { type: 'context', text: '    submit(data);' },
        ],
      },
    ],
  },
  {
    path: 'app/checkout/form.test.ts',
    hunks: [
      {
        start: 31,
        lines: [
          {
            type: 'context',
            text: '  it("rejects an empty postcode", () => {',
          },
          {
            type: 'remove',
            text: '    expect(errorFor("")).toBe("Required");',
          },
          {
            type: 'add',
            text: '    expect(errorFor("")).toBe("Enter a valid postcode");',
          },
          { type: 'add', text: '  });' },
          { type: 'add', text: '' },
          { type: 'add', text: '  it("accepts a spaced postcode", () => {' },
          { type: 'add', text: '    expect(errorFor("SW1A 1AA")).toBeNull();' },
          { type: 'context', text: '  });' },
        ],
      },
    ],
  },
]

const TOTAL_DEMO_LINES = DEMO_FILES.reduce(
  (sum, file) =>
    sum + file.hunks.reduce((lines, hunk) => lines + hunk.lines.length, 0),
  0,
)

/** Streams the demo edit in a line at a time, pausing offscreen. */
export function useDemoStream(enabled: () => boolean, root: Ref<HTMLElement | null>): {
  files: ComputedRef<FileChange[]>
  writing: ComputedRef<boolean>
  run: Ref<number>
  replay: () => void
} {
  const shown = ref(0)
  const visible = ref(false)
  const run = ref(0)

  watchEffect((onCleanup) => {
    const element = root.value
    if (!(enabled() && element)) {
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible.value = entry!.isIntersecting
    })
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  }, { flush: 'post' })

  const writing = computed(() => enabled() && shown.value < TOTAL_DEMO_LINES)

  watchEffect((onCleanup) => {
    if (!(writing.value && visible.value)) {
      return
    }
    const id = setTimeout(
      () => {
        shown.value = Math.min(TOTAL_DEMO_LINES, shown.value + 1)
      },
      shown.value === 0 ? DEMO_START_MS : DEMO_LINE_MS,
    )
    onCleanup(() => clearTimeout(id))
  }, { flush: 'post' })

  return {
    files: computed(() => takeLines(DEMO_FILES, shown.value)),
    writing,
    run,
    replay: () => {
      shown.value = 0
      run.value += 1
    },
  }
}
