// A new image supersedes any outstanding work. The worker is created lazily
// and can be terminated to release the WASM heap without affecting rendering.
export class Vision {
  #worker
  #url
  #pending
  #timer
  #sequence = 0
  #surface = document.createElement('canvas')

  constructor(task) {
    this.segment = task === 'segment'
  }

  dispose() {
    this.cancel()
    this.#release()
    this.#surface.width = 0
  }

  #release() {
    clearTimeout(this.#timer)
    if (!this.#url) return
    this.#worker?.terminate()
    URL.revokeObjectURL(this.#url)
    this.#worker = this.#url = null
  }

  cancel() {
    if (this.#pending) {
      this.#pending.resolve(null)
      this.#pending = null
      this.#release()
    }
  }

  estimate(source) {
    this.cancel()
    const aspect = source.width / source.height
    const height = this.segment ? 144 : 14 * Math.min(28, Math.max(6, Math.round(20 / Math.sqrt(aspect))))
    const width = this.segment ? 256 : 14 * Math.min(28, Math.max(6, Math.round(20 * Math.sqrt(aspect))))
    const scaled = this.#surface
    if (scaled.width !== width) scaled.width = width
    if (scaled.height !== height) scaled.height = height
    const ctx = scaled.getContext('2d', { willReadFrequently: true })
    if (!this.segment) ctx.imageSmoothingQuality = 'high'
    // A transparent area must not inherit pixels from the last image.
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(source, 0, 0, width, height)
    const pixels = ctx.getImageData(0, 0, width, height).data
    if (!this.segment) ctx.clearRect(0, 0, width, height)
    const task = { id: ++this.#sequence, width, height, pixels, segment: this.segment }
    return new Promise((resolve, reject) => {
      clearTimeout(this.#timer)
      this.#pending = { resolve, reject }
      const fail = (e) => {
        if (task.id !== this.#sequence || !this.#pending) return
        this.#pending = null
        this.#release()
        reject(e)
      }
      try {
        if (!this.#worker) {
          const content = (id) => document.getElementById(id).textContent
          this.#url = URL.createObjectURL(new Blob([content('estimate')], { type: 'text/javascript' }))
          this.#worker = new Worker(this.#url)
          task.weights = content(this.segment ? 'segment' : 'weights')
          task.runtime = content('runtime')
        }
        this.#worker.onerror = (e) => fail(new Error(e.message))
        this.#worker.onmessage = ({ data }) => {
          if (data.id !== task.id || task.id !== this.#sequence || !this.#pending) return
          if (data.error) return fail(new Error(data.error))
          this.#pending = null
          this.#timer = setTimeout(() => this.#release(), 30000)
          resolve(data)
        }
        this.#timer = setTimeout(() => fail(new Error('Depth estimation timed out')), 45000)
        this.#worker.postMessage(task, [pixels.buffer])
      } catch (e) {
        fail(e)
      }
    })
  }
}
