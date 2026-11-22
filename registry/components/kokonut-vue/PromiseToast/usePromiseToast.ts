/**
 * The toasts and what to do with them: a Vue composable ported from the `usePromiseToast` hook in Kokonut UI's promise-toast (https://kokonutui.com/docs/feedback/promise-toast, MIT).
 */
import { shallowRef } from 'vue'

export type ToastStatus = 'loading' | 'success' | 'error'

/** A title, or a title and a second line. */
export type ToastLines = string | [string, string]

/** Counted work, shown as "Building 12 of 24 pages" with a filling edge. */
export interface ToastCount {
  total: number
  unit: string
  verb: string
}

export interface ToastOptions<T> {
  /** The title while it works. */
  loading: string
  /** A second line while it works, e.g. who the invite is going to. */
  waiting?: string
  /** Counted work. The task reports how far it is with `report(done)`. */
  count?: ToastCount
  /** What it says when the task resolves, from what it resolved with. */
  success: ToastLines | ((value: T) => ToastLines)
  /** What it says when the task throws. Retry runs the task again. */
  error: ToastLines | ((error: unknown) => ToastLines)
  /** Offers Undo once it lands, running this. */
  undo?: {
    run: () => Promise<unknown>
    loading?: ToastLines
    success?: ToastLines
  }
}

/** The work behind a toast. `report` moves a counted toast along. */
export type ToastTask<T> = (report: (done: number) => void) => Promise<T>

export interface ToastState {
  id: number
  status: ToastStatus
  title: string
  body: string
  /** How many times the task has run. */
  attempt: number
  /** Counted work done so far, while a counted task runs. */
  done?: number
  undone?: boolean
  task: ToastTask<unknown>
  options: ToastOptions<unknown>
}

/** What `usePromiseToast` returns, and what `<Toaster>` takes. */
export interface PromiseToaster {
  /** The toasts, oldest first. */
  readonly toasts: ToastState[]
  /** Runs the task as a toast and returns the toast's id. */
  show: <T>(task: ToastTask<T>, options: ToastOptions<T>) => number
  dismiss: (id: number) => void
  retry: (toast: ToastState) => void
  undo: (toast: ToastState) => void
}

function split(lines: ToastLines): [string, string] {
  return typeof lines === 'string' ? [lines, ''] : lines
}

function linesFor<V>(
  lines: ToastLines | ((value: V) => ToastLines),
  value: V,
): [string, string] {
  return split(typeof lines === 'function' ? lines(value) : lines)
}

/** A toaster with nothing in it, for a `<Toaster>` that was given none. */
export function emptyToaster(): PromiseToaster {
  return {
    toasts: [],
    show: () => 0,
    dismiss: () => {},
    retry: () => {},
    undo: () => {},
  }
}

/**
 * The toasts and what to do with them. `show` takes the work as a function,
 * so Retry can run it again, and returns the toast's id.
 */
export function usePromiseToast(): PromiseToaster {
  const toasts = shallowRef<ToastState[]>([])
  let nextId = 1

  function update(id: number, patch: Partial<ToastState>): void {
    toasts.value = toasts.value.map(t => (t.id === id ? { ...t, ...patch } : t))
  }

  function dismiss(id: number): void {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function settle(id: number, task: ToastTask<unknown>, options: ToastOptions<unknown>): void {
    task(done => update(id, { done })).then(
      (value) => {
        const [title, body] = linesFor(options.success, value)
        update(id, { status: 'success', title, body, done: undefined })
      },
      (error: unknown) => {
        const [title, body] = linesFor(options.error, error)
        update(id, { status: 'error', title, body, done: undefined })
      },
    )
  }

  function show<T>(task: ToastTask<T>, options: ToastOptions<T>): number {
    const id = nextId++
    const state: ToastState = {
      id,
      status: 'loading',
      title: options.loading,
      body: options.waiting ?? '',
      attempt: 1,
      task: task as ToastTask<unknown>,
      options: options as ToastOptions<unknown>,
    }
    toasts.value = [...toasts.value, state]
    settle(id, state.task, state.options)
    return id
  }

  function retry(toast: ToastState): void {
    update(toast.id, {
      status: 'loading',
      title: 'Trying again',
      body: toast.options.waiting ?? '',
      attempt: toast.attempt + 1,
      done: undefined,
    })
    settle(toast.id, toast.task, toast.options)
  }

  function undo(toast: ToastState): void {
    const back = toast.options.undo
    if (!back)
      return
    const [title, body] = split(back.loading ?? 'Reverting')
    update(toast.id, { status: 'loading', title, body, undone: true })
    back.run().then(
      () => {
        const [doneTitle, doneBody] = split(back.success ?? 'Reverted')
        update(toast.id, {
          status: 'success',
          title: doneTitle,
          body: doneBody,
        })
      },
      (error: unknown) => {
        const [failTitle, failBody] = linesFor(toast.options.error, error)
        update(toast.id, {
          status: 'error',
          title: failTitle,
          body: failBody,
        })
      },
    )
  }

  return {
    get toasts() {
      return toasts.value
    },
    show,
    dismiss,
    retry,
    undo,
  }
}
