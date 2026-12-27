import { surface } from './imprint.js'
import { Vision } from './depth.js'

// No microphone or recording. The most recent camera frame is passed to
// WebGL as a texture. The mask has its own lower, bounded sampling rate.
export class Mirror {
  video = document.createElement('video')
  active = false
  #ticket = 0
  #last = -1
  #maskTime = -1
  #vision = new Vision('segment')
  #busy = false
  #failed = false
  #mask = null

  async start() {
    const ticket = ++this.#ticket
    if (!navigator.mediaDevices?.getUserMedia) throw Error('Camera access is unavailable.')
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 640 } },
      audio: false
    })
    if (ticket !== this.#ticket) {
      for (const track of stream.getTracks()) track.stop()
      return null
    }
    const camera = this.video
    camera.muted = true
    camera.playsInline = true
    camera.srcObject = stream
    await camera.play()
    if (ticket !== this.#ticket) return null
    this.active = true
    this.#last = this.#maskTime = -1
    this.#busy = this.#failed = false
    return this.frame()
  }

  async #segment(ocean, warning) {
    this.#busy = true
    const ticket = this.#ticket
    try {
      const result = await this.#vision.estimate(this.video)
      if (!result || ticket !== this.#ticket) return
      this.#mask = result.area > 0.035 ? result : null
      ocean.segment(this.#mask)
    } catch {
      if (ticket !== this.#ticket) return
      this.#failed = true
      this.#mask = null
      ocean.segment(null)
      warning('Foreground detection is unavailable. Showing the full frame.')
    } finally {
      if (ticket === this.#ticket) this.#busy = false
    }
  }

  update(ocean, warning) {
    if (!this.active || this.video.readyState < 2) return
    const now = this.video.currentTime
    if (now - this.#last < 0.026) return
    this.#last = now
    ocean.mirror(this.video)
    if (!this.#busy && !this.#failed && now - this.#maskTime > 0.046) {
      this.#maskTime = now
      this.#segment(ocean, warning)
    }
  }

  frame() {
    const camera = this.video
    const canvas = surface(camera.videoWidth, camera.videoHeight)
    const ctx = canvas.getContext('2d')
    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(camera, 0, 0)
    return canvas
  }

  freeze() {
    const source = this.frame()
    if (!this.#mask) return { source, cutout: source }
    const { width, height, mask } = this.#mask
    const alpha = surface(width, height),
      c = alpha.getContext('2d')
    const image = c.createImageData(width, height)
    for (let i = 0; i < mask.length; i++)
      image.data[i * 4 + 3] = Math.max(0, Math.min(255, (mask[i] - 88) * 3))
    c.putImageData(image, 0, 0)
    const cutout = surface(source.width, source.height),
      ctx = cutout.getContext('2d')
    ctx.drawImage(source, 0, 0)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.translate(source.width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(alpha, 0, 0, source.width, source.height)
    return { source, cutout }
  }

  stop() {
    ++this.#ticket
    this.active = false
    this.video.pause()
    for (const track of this.video.srcObject?.getTracks() ?? []) track.stop()
    this.video.srcObject = null
    this.#mask = null
    this.#vision.dispose()
  }
}
