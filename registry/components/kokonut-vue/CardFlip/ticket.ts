/* Demo faces: an event ticket. Pass your own front and back to replace them. */

export const TICKET = {
  event: 'Fieldwork Sessions',
  edition: 'Vol. 04',
  date: 'Sat 21 Nov',
  time: '19:30',
  venue: 'Hall B, Pier 7',
  holder: 'Jordan Vale',
  number: '004182',
  gate: 'C',
  section: 'Floor',
  row: 'F',
  seat: '14',
}

// A deterministic, QR-like code: three finder squares and seeded modules.
export const QR_SIZE = 21

export function buildQrPath(size: number, seed: number): string {
  let state = seed
  const random = (): number => {
    state = (state * 16_807) % 2_147_483_647
    return state / 2_147_483_647
  }
  const far = size - 7
  const inFinder = (x: number, y: number): boolean =>
    (x < 8 && y < 8) || (x >= far - 1 && y < 8) || (x < 8 && y >= far - 1)
  const finderCell = (x: number, y: number): boolean => {
    const fx = x >= far ? x - far : x
    const fy = y >= far ? y - far : y
    if (fx > 6 || fy > 6 || fx < 0 || fy < 0)
      return false
    return Math.max(Math.abs(fx - 3), Math.abs(fy - 3)) !== 2
  }
  let d = ''
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const on = inFinder(x, y) ? finderCell(x, y) : random() > 0.52
      if (on)
        d += `M${x} ${y}h1v1h-1z`
    }
  }
  return d
}

export const QR_PATH = buildQrPath(QR_SIZE, 4182)
