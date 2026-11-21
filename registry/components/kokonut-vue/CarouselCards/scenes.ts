import type { RailScene } from '.'

export const TONE = {
  sun: 'fill-white dark:fill-zinc-400',
  far: 'fill-zinc-300 dark:fill-zinc-800',
  mid: 'fill-zinc-400 dark:fill-zinc-900',
  near: 'fill-zinc-600 dark:fill-zinc-950',
  sky: 'fill-zinc-200 dark:fill-zinc-700',
} as const

type Tone = keyof typeof TONE

export interface Shape {
  tag: 'path' | 'circle' | 'rect'
  tone: Tone
  attrs: Record<string, string | number>
}

export interface SceneLayer {
  /** Parallax travel each way, as a share of the layer width. */
  depth: number
  shapes: Shape[]
}

const path = (tone: Tone, d: string): Shape => ({ tag: 'path', tone, attrs: { d } })
const circle = (tone: Tone, cx: number, cy: number, r: number): Shape => ({ tag: 'circle', tone, attrs: { cx, cy, r } })
const rect = (tone: Tone, x: number, y: number, width: number, height: number): Shape => ({ tag: 'rect', tone, attrs: { x, y, width, height } })

function pines(xs: number[], base: number, height: number): string {
  return xs
    .map((x, i) => `M${x - 5} ${base}L${x} ${base - height - (i % 3) * 4}L${x + 5} ${base}Z`)
    .join('')
}

function windows(x: number, y: number, cols: number, rows: number): Shape[] {
  const out: Shape[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r * 7 + c * 3) % 4 !== 0)
        out.push(rect('sky', x + c * 7, y + r * 9, 3, 3))
    }
  }
  return out
}

export const SCENES: Record<RailScene, SceneLayer[]> = {
  city: [
    { depth: 2, shapes: [circle('sun', 150, 56, 16)] },
    { depth: 4, shapes: [path('far', 'M0 128Q60 98 120 116T208 106V200H0Z')] },
    { depth: 7, shapes: [path('mid', 'M0 152H18V138L26 130L34 138V146H48V128H62V140H76V132L84 124L92 132V150H110V136H126V146H140V126L150 118L160 126V148H176V138H192V150H208V200H0Z')] },
    {
      depth: 11,
      shapes: [
        path('near', 'M0 180Q104 164 208 178V200H0Z'),
        path('near', 'M74 170V152Q74 148 78 148H118Q122 148 122 152V168Z'),
        rect('sky', 80, 152, 8, 7),
        rect('sky', 94, 152, 8, 7),
        rect('sky', 108, 152, 8, 7),
      ],
    },
  ],
  mountains: [
    { depth: 2, shapes: [circle('sun', 54, 48, 12)] },
    {
      depth: 4,
      shapes: [
        path('far', 'M0 122L30 92L52 108L84 60L112 100L140 72L172 110L208 86V200H0Z'),
        path('sun', 'M74 75L84 60L94 75L88 71L83 77Z'),
        path('sun', 'M133 82L140 72L148 82L143 79Z'),
      ],
    },
    { depth: 7, shapes: [path('mid', 'M0 152L40 118L70 140L104 110L140 146L176 120L208 140V200H0Z')] },
    { depth: 11, shapes: [path('near', `M0 182Q60 164 120 174T208 168V200H0Z${pines([18, 30, 42, 162, 176, 190], 178, 20)}`)] },
  ],
  dunes: [
    { depth: 2, shapes: [circle('sun', 128, 66, 22)] },
    { depth: 4, shapes: [path('far', 'M0 128Q50 104 100 124Q150 142 208 112V200H0Z')] },
    { depth: 7, shapes: [path('mid', 'M0 158Q70 120 130 150Q170 168 208 146V200H0Z')] },
    { depth: 11, shapes: [path('near', 'M0 188Q40 160 96 176Q150 194 208 170V200H0Z')] },
  ],
  lake: [
    { depth: 2, shapes: [circle('sun', 160, 42, 8)] },
    { depth: 4, shapes: [path('far', `M0 142V130H208V142Z${pines([8, 20, 32, 44, 56, 68, 80, 92, 104, 116, 128, 140, 152, 164, 176, 188, 200], 132, 14)}`)] },
    {
      depth: 7,
      shapes: [
        rect('mid', 0, 142, 208, 58),
        path('sky', 'M40 156H96V158H40ZM120 166H184V168H120ZM24 176H76V178H24Z'),
      ],
    },
    {
      depth: 11,
      shapes: [
        path('near', 'M0 184Q60 172 120 182T208 178V200H0Z'),
        path('near', 'M132 180V162L148 148L164 162V180Z'),
        rect('sun', 145, 166, 6, 6),
      ],
    },
  ],
  islands: [
    { depth: 2, shapes: [circle('sun', 52, 54, 14)] },
    {
      depth: 4,
      shapes: [
        rect('mid', 0, 130, 208, 70),
        path('far', 'M96 131Q130 104 176 126L188 131Z'),
        path('far', 'M10 131Q30 120 52 131Z'),
      ],
    },
    {
      depth: 7,
      shapes: [
        path('near', 'M52 160H88L82 167H58Z'),
        path('sun', 'M70 157V122L90 157Z'),
        path('sky', 'M66 157V130L54 157Z'),
        path('far', 'M20 178H60V180H20ZM110 172H170V174H110Z'),
      ],
    },
    { depth: 11, shapes: [path('near', 'M0 200V182Q20 170 44 180Q60 187 70 200ZM150 200Q170 176 208 176V200Z')] },
  ],
  skyline: [
    { depth: 2, shapes: [circle('sun', 40, 40, 9)] },
    { depth: 4, shapes: [path('far', 'M0 200V120H16V96H30V120H44V80H58V112H76V60H82V40H86V60H92V110H110V90H128V118H150V70H166V112H180V96H196V124H208V200Z')] },
    {
      depth: 7,
      shapes: [
        path('mid', 'M0 200V140H24V118H50V146H70V108H100V150H120V126H148V134H170V112H196V144H208V200Z'),
        ...windows(74, 116, 3, 4),
        ...windows(174, 120, 3, 3),
        ...windows(28, 126, 3, 2),
      ],
    },
    { depth: 11, shapes: [path('near', 'M0 170H208V178H0ZM10 178H18V200H10ZM70 178H78V200H70ZM130 178H138V200H130ZM190 178H198V200H190Z')] },
  ],
  terraces: [
    { depth: 2, shapes: [circle('sun', 104, 58, 15)] },
    { depth: 4, shapes: [path('far', 'M0 108Q104 76 208 102V200H0Z')] },
    { depth: 7, shapes: [path('mid', 'M0 136Q104 112 208 132V200H0ZM0 148Q104 126 208 146V150Q104 130 0 152ZM0 164Q104 142 208 162V166Q104 146 0 168Z')] },
    { depth: 11, shapes: [path('near', 'M0 184Q104 162 208 180V200H0ZM24 184Q20 166 27 148H30Q24 166 28 184ZM28 148Q15 140 6 148Q16 143 28 151ZM28 148Q41 138 51 146Q39 142 28 151ZM28 148Q23 134 12 132Q24 136 29 149ZM28 148Q35 134 45 132Q33 138 29 149Z')] },
  ],
  coast: [
    { depth: 2, shapes: [circle('sun', 56, 92, 13)] },
    {
      depth: 4,
      shapes: [
        rect('mid', 0, 112, 208, 88),
        path('far', 'M118 200V122Q150 96 208 98V200Z'),
      ],
    },
    {
      depth: 7,
      shapes: [
        path('near', 'M208 200V128Q172 132 150 160Q136 182 112 200Z'),
        path('sun', 'M208 146Q178 150 162 170Q150 186 136 200H140Q154 188 166 172Q182 154 208 150Z'),
      ],
    },
    { depth: 11, shapes: [path('near', 'M0 200V172Q50 156 100 200Z')] },
  ],
}
