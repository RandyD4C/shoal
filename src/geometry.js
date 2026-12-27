// Each fish has a station in a formation. The fourth fields hold animation
// parameters rather than spatial coordinates.
export class Formation {
  constructor(count, kind, name) {
    this.kind = kind
    this.name = name
    this.point = new Float32Array(count * 4)
    this.paint = new Float32Array(count * 4)
    this.frame = new Float32Array(count * 4)
  }

  set(i, x, y, z, along, r, g, b, size, nx, ny, nz, part) {
    const offset = i * 4
    this.point.set([x, y, z, along], offset)
    this.paint.set([r, g, b, size], offset)
    this.frame.set([nx, ny, nz, part], offset)
  }
}

export const TAU = 2 * Math.PI
export const mix = (a, b, t) => a + (b - a) * t
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const smooth = (a, b, x) => {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}

export function randomStream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

// Cubic interpolation of a series of cross sections at nonuniform stations.
export function section(rows, t) {
  let i = 0
  while (i < rows.length - 2 && t > rows[i + 1][0]) i++
  const a = rows[Math.max(0, i - 1)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[Math.min(rows.length - 1, i + 2)]
  const w = c[0] - b[0],
    u = clamp((t - b[0]) / w)
  const result = []
  for (let j = 1; j < b.length; j++) {
    const m1 = ((c[j] - a[j]) * w) / (c[0] - a[0])
    const m2 = ((d[j] - b[j]) * w) / (d[0] - b[0])
    result.push(b[j] + u * (m1 + u * (3 * (c[j] - b[j]) - 2 * m1 - m2 + u * (m1 + m2 - 2 * (c[j] - b[j])))))
  }
  return result
}
