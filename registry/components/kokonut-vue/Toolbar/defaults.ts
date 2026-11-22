import type { DockTool } from './dock'
import { Circle, Hand, MessageCircle, MousePointer2, PenTool, Slash, Square, Type } from '@lucide/vue'

export const DEFAULT_TOOLS: DockTool[] = [
  {
    id: 'select',
    label: 'Select',
    icon: MousePointer2,
    shortcut: 'V',
    cursor: 'default',
  },
  { id: 'hand', label: 'Hand', icon: Hand, shortcut: 'H', cursor: 'grab' },
  {
    id: 'shapes',
    label: 'Shapes',
    icon: Square,
    tools: [
      {
        id: 'rectangle',
        label: 'Rectangle',
        icon: Square,
        shortcut: 'R',
        cursor: 'crosshair',
      },
      {
        id: 'ellipse',
        label: 'Ellipse',
        icon: Circle,
        shortcut: 'O',
        cursor: 'crosshair',
      },
      {
        id: 'line',
        label: 'Line',
        icon: Slash,
        shortcut: 'L',
        cursor: 'crosshair',
      },
    ],
  },
  {
    id: 'pen',
    label: 'Pen',
    icon: PenTool,
    shortcut: 'P',
    cursor: 'crosshair',
  },
  { id: 'text', label: 'Text', icon: Type, shortcut: 'T', cursor: 'text' },
  {
    id: 'comment',
    label: 'Comment',
    icon: MessageCircle,
    shortcut: 'C',
    cursor: 'crosshair',
  },
]
