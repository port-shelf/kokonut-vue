import type { Component } from 'vue'
import type { ToolCall, ToolCallState } from '.'
import { FilePen, Globe, Send, SquareTerminal, Wrench } from '@lucide/vue'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const HOLD_MS = 900
export const OUTPUT_TICK_MS = 380

const TERMINAL_TOOL = /bash|shell|terminal|exec|command/
const FILE_TOOL = /write|edit|file|patch/
const WEB_TOOL = /fetch|web|browse|http|search/
const SEND_TOOL = /mail|send|message|post/

/** Each kind of tool gets its own tint, so a glance tells them apart. */
export function toolTint(tool: string): string {
  const name = tool.toLowerCase()
  if (TERMINAL_TOOL.test(name)) {
    return 'text-emerald-600 dark:text-emerald-400'
  }
  if (FILE_TOOL.test(name)) {
    return 'text-violet-600 dark:text-violet-400'
  }
  if (WEB_TOOL.test(name)) {
    return 'text-sky-600 dark:text-sky-400'
  }
  if (SEND_TOOL.test(name)) {
    return 'text-blue-600 dark:text-blue-400'
  }
  return 'text-zinc-500 dark:text-zinc-400'
}

export function toolIcon(tool: string): Component {
  const name = tool.toLowerCase()
  if (TERMINAL_TOOL.test(name)) {
    return SquareTerminal
  }
  if (FILE_TOOL.test(name)) {
    return FilePen
  }
  if (WEB_TOOL.test(name)) {
    return Globe
  }
  if (SEND_TOOL.test(name)) {
    return Send
  }
  return Wrench
}

export function inputSummary(input: ToolCall['input']): string | undefined {
  return typeof input === 'string' ? input : Object.values(input)[0]?.toString()
}

/** What the trace line says, as [while running, once done]. */
function verbsFor(tool: string): [string, string] {
  const name = tool.toLowerCase()
  if (TERMINAL_TOOL.test(name)) {
    return ['Running', 'Ran']
  }
  if (FILE_TOOL.test(name)) {
    return ['Editing', 'Edited']
  }
  if (WEB_TOOL.test(name)) {
    return ['Fetching', 'Fetched']
  }
  if (SEND_TOOL.test(name)) {
    return ['Sending', 'Sent']
  }
  return ['Using', 'Used']
}

export function verbOf(call: ToolCall): string {
  const [running, done] = verbsFor(call.tool)
  const state: ToolCallState = call.state
  switch (state) {
    case 'approval-responded':
      return running
    case 'output-denied':
      return 'Denied'
    case 'output-error':
      return 'Failed'
    default:
      return done
  }
}
