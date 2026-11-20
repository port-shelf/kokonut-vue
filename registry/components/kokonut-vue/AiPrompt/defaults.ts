import type { PromptCommand, PromptModel } from '.'
import { AlignLeft, Code2, Languages, Lightbulb } from '@lucide/vue'

export const DEFAULT_COMMANDS: PromptCommand[] = [
  { id: 'summarize', label: 'Summarize', description: 'Shorten text or files', icon: AlignLeft },
  { id: 'translate', label: 'Translate', description: 'Into another language', icon: Languages },
  { id: 'explain', label: 'Explain', description: 'Step by step, in plain words', icon: Lightbulb },
  { id: 'code', label: 'Write code', description: 'Functions, tests and fixes', icon: Code2 },
]

export const DEFAULT_MODELS: PromptModel[] = [
  {
    name: 'Claude Opus 5.5',
    description: 'Most capable, for complex work',
    efforts: ['Low', 'Medium', 'High', 'Max'],
    defaultEffort: 'High',
  },
  {
    name: 'Claude Sonnet 5.5',
    description: 'Fast and smart for everyday tasks',
    efforts: ['Low', 'Medium', 'High', 'Max'],
    defaultEffort: 'Medium',
  },
  {
    name: 'Claude Fable 5.1',
    description: 'Newest model, free to try this weekend',
    efforts: ['Low', 'Medium', 'High'],
    defaultEffort: 'Medium',
  },
  {
    name: 'Claude Haiku 5.5',
    description: 'Fastest, no thinking step',
  },
]
