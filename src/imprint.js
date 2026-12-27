import { Formation, randomStream, clamp, smooth, mix } from './geometry.js'

export function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

// Keep only decoded pixels. A photo's metadata and original file are never
// embedded in the formation. SVG and other active formats are not accepted.
export async function photoCanvas(file) {
  const label = 'Choose a PNG, JPEG, WebP or AVIF image.'
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type)) throw Error(label)
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw Error('Couldn’t read this file. ' + label)
  }
  try {
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height))
    const canvas = surface(bitmap.width * scale, bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    bitmap.close()
  }
}

export function lettering(value) {
  const text = value.trim()
  if (!text) return null
  const canvas = surface(10, 10)
  const ctx = canvas.getContext('2d')
  ctx.font = '720 170px "Bricolage Grotesque", sans-serif'
  ctx.letterSpacing = '8px'
  const m = ctx.measureText(text)
  const w = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight)
  const h = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)
  const scale = Math.min(2, 1500 / w)
  canvas.width = Math.ceil(w * scale) + 6
  canvas.height = Math.ceil(h * scale) + 6
  ctx.translate(3, 3)
  ctx.scale(scale, scale)
  ctx.font = '720 170px "Bricolage Grotesque", sans-serif'
  ctx.letterSpacing = '8px'
  ctx.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
  return canvas
}

// Inverse of the display transform. Store a compact linear-light palette
// so a dark shirt and a night sky survive the bloom and film response.
const radiance = Float32Array.from({ length: 256 }, (_, i) => {
  const y = (i / 262) ** (1 / 0.48)
  const a = 2.51 - 2.43 * y,
    b = 0.03 - 0.59 * y
  return (0.9 * (Math.sqrt(b * b + 0.56 * y * a) - b)) / (2 * a)
})

function weightMap(pixels, width, height, photo) {
  let area = 0
  const weights = new Float32Array(width * height)
  for (let y = 0, i = 0; y < height; y++) {
    const fy = Math.min(y + 0.5, height - y - 0.5) / height
    for (let x = 0; x < width; x++, i++) {
      const alpha = pixels[i * 4 + 3] / 255
      if (alpha < 0.06) continue
      const d = Math.min(fy, (x + 0.5) / width, (width - x - 0.5) / width)
      const w = alpha * (photo ? 0.12 + 0.88 * smooth(0, 0.046, d) : 1)
      weights[i] = w
      area += w
    }
  }
  return { weights, area }
}

// Stratification by painted area keeps the number of fish constant for
// hairline strokes, solid letters, cut-outs and ordinary photographs.
export function imprint(count, canvas, mode = 'photo') {
  if (!canvas) return null
  const photo = mode === 'photo' || mode === 'mirror'
  const shape = new Formation(
    count,
    mode === 'mirror' ? 6 : photo ? 5 : 4,
    { photo: 'Photograph', text: 'Lettering', draw: 'Sketch', mirror: 'Mirror' }[mode]
  )
  const { width, height } = canvas
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const pixels = ctx.getImageData(0, 0, width, height).data
  const { weights, area } = weightMap(pixels, width, height, photo)
  if (area < 0.1) return null
  const scale =
    mode === 'draw'
      ? Math.min(10 / width, 5.4 / height)
      : Math.min(9.2 / width, (photo ? 5.15 : 4.4) / height)
  shape.width = width * scale
  const size = clamp(Math.sqrt(area * scale * scale) * 0.157, 0.55, 1.86)
  const seed = randomStream(6753)
  const step = area / count
  let cell = 0,
    sum = weights[0]
  for (let i = 0; i < count; i++) {
    const target = (i + 0.01 + 0.98 * seed()) * step
    while (sum < target && cell < weights.length - 1) sum += weights[++cell]
    const u = ((cell % width) + seed()) / width,
      v = (Math.floor(cell / width) + seed()) / height
    const x = (u - 0.5) * width * scale,
      y = (0.5 - v) * height * scale
    const c = cell * 4
    const j = seed()
    if (photo) {
      shape.set(
        i,
        x,
        y,
        0,
        0,
        radiance[pixels[c]],
        radiance[pixels[c + 1]],
        radiance[pixels[c + 2]],
        size * (0.93 + j * 0.24),
        u,
        v,
        1,
        0
      )
    } else {
      // Recess the edges and bring the stroke centre forward.
      const rad = Math.max(1, Math.round(0.27 / scale))
      const side = [cell - rad, cell + rad, cell - rad * width, cell + rad * width]
      let fullness = 0
      for (const index of side) fullness += weights[index] || 0
      const thickness = 0.066 + fullness * 0.067
      const z = Math.cos(j * 6.283) * thickness
      const dusk = smooth(0.18, 0.96, 1 - v + 0.19 * Math.sin(6 * u) + 0.14 * j)
      const amber = smooth(0.23, 0.8, j) * smooth(0.51, 0.31, v + 0.25 * Math.sin(u * 9))
      const r = mix(0.046 + 0.33 * dusk, 1.86, amber)
      const g = mix(0.34 + 0.54 * dusk, 0.74, amber)
      const b = mix(0.78 + 0.5 * dusk, 0.14, amber)
      shape.set(
        i,
        x,
        y,
        z,
        0,
        r,
        g,
        b,
        size * (0.87 + j * 0.34),
        0,
        Math.sin(j * 6.283),
        Math.cos(j * 6.283),
        mode === 'text' ? 1 : 0
      )
    }
  }
  return shape
}

// A measured-depth relief is not a closed mesh. Reproject the points about
// their original camera so the face-on silhouette of the photo stays intact.
export function sculpt(photo, field) {
  const { depth, width, height } = field
  const read = (x, y) => depth[y * width + x]
  for (let i = 0; i < photo.point.length; i += 4) {
    const x = clamp(photo.frame[i] * width - 0.5, 0, width - 1)
    const y = clamp(photo.frame[i + 1] * height - 0.5, 0, height - 1)
    const ix = Math.floor(x),
      iy = Math.floor(y),
      jx = Math.min(ix + 1, width - 1),
      jy = Math.min(iy + 1, height - 1)
    const top = mix(read(ix, iy), read(jx, iy), x - ix)
    const bot = mix(read(ix, jy), read(jx, jy), x - ix)
    photo.point[i + 2] = (mix(top, bot, y - iy) - 0.5) * 2.65
  }
}
