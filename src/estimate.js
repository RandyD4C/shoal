// Runs in an isolated worker. Only reduced-resolution RGB values reach it.
import { InferenceSession, Tensor, env } from 'onnxruntime-web/wasm'
import { decode } from './binary.js'

async function inflate(base64) {
  const packed = decode(base64)
  const stream = new Response(packed).body.pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function load(weights, runtime) {
  env.wasm.numThreads = 1
  env.wasm.wasmPaths = { wasm: 'data:application/wasm,' }
  env.wasm.wasmBinary = await inflate(runtime)
  env.logLevel = 'error'
  return InferenceSession.create(await inflate(weights), { executionProviders: ['wasm'] })
}

// Clip outliers. A single reflective pixel shouldn't flatten the entire relief.
function relief(data) {
  const ordered = data.slice().sort()
  const lo = ordered[Math.floor(ordered.length * 0.015)]
  const hi = ordered[Math.floor(ordered.length * 0.985)]
  if (!Number.isFinite(lo + hi)) throw Error('Unusable depth field')
  if (hi - lo < 0.001) return data.fill(0.5)
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.min(1, Math.max(0, (data[i] - lo) / (hi - lo))) || 0
  }
  return data
}

let model
self.onmessage = async ({ data }) => {
  const { id, weights, runtime, width, height, pixels, segment } = data
  try {
    model ??= load(weights, runtime)
    const session = await model
    const n = width * height,
      rgb = new Float32Array(n * 3)
    if (segment) {
      for (let i = 0; i < n; i++) {
        rgb[i] = pixels[4 * i] / 255
        rgb[i + n] = pixels[4 * i + 1] / 255
        rgb[i + 2 * n] = pixels[4 * i + 2] / 255
      }
      const input = new Tensor('float32', rgb, [1, 3, height, width])
      const { alphas } = await session.run({ pixel_values: input })
      const mask = new Uint8Array(n)
      let area = 0
      for (let i = 0; i < n; i++) {
        mask[i] = Math.round(alphas.data[i] * 255)
        area += mask[i]
      }
      self.postMessage({ id, width, height, mask, area: area / (255 * n) }, [mask.buffer])
      return
    }
    for (let i = 0; i < n; i++) {
      rgb[i] = (pixels[4 * i] / 255 - 0.485) / 0.229
      rgb[i + n] = (pixels[4 * i + 1] / 255 - 0.456) / 0.224
      rgb[i + 2 * n] = (pixels[4 * i + 2] / 255 - 0.406) / 0.225
    }
    const input = new Tensor('float32', rgb, [1, 3, height, width])
    const { predicted_depth: output } = await session.run({ pixel_values: input })
    const depth = relief(output.data)
    self.postMessage({ id, width, height, depth }, [depth.buffer])
  } catch (e) {
    self.postMessage({ id, error: String(e) })
  }
}
