import { Formation } from './geometry.js'
import { decode } from './binary.js'

function encode(bytes) {
  if (bytes.toBase64) return bytes.toBase64()
  let binary = ''
  for (let i = 0; i < bytes.length; i += 16384)
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(binary)
}

// Store only the selected formation. Presets can be regenerated from their
// seed. With custom work, 1/4096 world units is well below a screen pixel.
// Never serialize the live DOM, source photograph or any other open work.
export function pack(form, count, time) {
  const meta = { kind: form.kind, name: form.name, count, time, width: form.width }
  let data = ''
  if (form.kind >= 4) {
    const packed = new Int16Array(12 * count)
    let i = 0
    for (const source of [form.point, form.paint, form.frame]) {
      for (const value of source) packed[i++] = Math.round(value * 4096)
    }
    data = encode(new Uint8Array(packed.buffer))
  }
  const head = encode(new TextEncoder().encode(JSON.stringify(meta)))
  return head + '.' + data
}

export function unpack(text, makers, limit = 65536) {
  const [head, data] = text.split('.')
  const meta = JSON.parse(new TextDecoder().decode(decode(head)))
  const { kind, count, name, width, time } = meta
  if (!Number.isInteger(count) || count < 1 || count > 65536) throw Error('Invalid school size')
  const visible = Math.min(count, limit)
  if (kind < 4) {
    const make = makers[kind]
    if (!make) throw Error('Unknown formation')
    return { form: make(visible), time }
  }
  const values = new Int16Array(decode(data).buffer)
  if (values.length !== count * 12) throw Error('Incomplete formation')
  const form = new Formation(visible, kind, name)
  form.width = width
  // On a software renderer, take an even sample across the image. Keep
  // each position paired with the same paint and tangent.
  let base = 0
  for (const target of [form.point, form.paint, form.frame]) {
    for (let i = 0; i < visible; i++) {
      const offset = base + 4 * Math.floor(((i + 0.5) * count) / visible)
      for (let j = 0; j < 4; j++) target[4 * i + j] = values[offset + j] / 4096
    }
    base += count * 4
  }
  return { form, time }
}

export function interactiveFile(template, form, count, time) {
  const html = new TextDecoder().decode(decode(template))
  return new Blob([html.replace('/*PLAYBACK*/', () => pack(form, count, time))], {
    type: 'text/html;charset=utf-8'
  })
}
