import { drawingPlane } from './view.js'
import { surface } from './imprint.js'
import { clamp } from './geometry.js'

// Keep vector strokes for undo. The raster surface doubles as input to the
// same sampler used for letters, so gaps and overlapping strokes work alike.
export class Sketch {
  strokes = []
  undone = []
  pointer = null
  constructor(canvas, undo, redo, change) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })
    this.change = change
    this.undoButton = undo
    this.redoButton = redo
    undo.onclick = () => this.undo()
    redo.onclick = () => this.redo()
    const xy = (e) => {
      const rect = canvas.getBoundingClientRect()
      return [
        clamp((e.clientX - rect.left) / rect.width) * canvas.width,
        clamp((e.clientY - rect.top) / rect.height) * canvas.height
      ]
    }
    canvas.onpointerdown = (e) => {
      if (e.button !== 0 || this.pointer !== null) return
      canvas.setPointerCapture(e.pointerId)
      this.pointer = e.pointerId
      this.undone = []
      this.strokes.push([xy(e)])
      this.paint()
    }
    canvas.onpointermove = (e) => {
      if (e.pointerId !== this.pointer) return
      const stroke = this.strokes.at(-1)
      const p = xy(e),
        last = stroke.at(-1)
      if (p[0] === last[0] && p[1] === last[1]) return
      stroke.push(p)
      this.paint()
    }
    canvas.onlostpointercapture = (e) => {
      if (e.pointerId !== this.pointer) return
      this.pointer = null
      this.publish()
    }
  }
  begin() {
    this.strokes = []
    this.undone = []
    this.pointer = null
    this.canvas.width = Math.min(1000, Math.max(310, Math.round((608 * innerWidth) / innerHeight)))
    this.canvas.height = 540
    this.lineWidth = this.canvas.width < 630 ? 18 : 24
    this.resize()
    this.paint()
    this.undoButton.disabled = this.redoButton.disabled = true
  }
  end() {
    this.pointer = null
    this.strokes = []
    this.undone = []
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }
  resize() {
    const w = this.canvas.width / 100
    const { unit } = drawingPlane(w, innerWidth, innerHeight)
    this.canvas.style.width = w * unit + 'px'
    this.canvas.style.height = 5.4 * unit + 'px'
    this.canvas.style.transform = innerWidth / innerHeight < 0.88 ? 'translateY(-3.1vh)' : 'none'
  }
  undo() {
    if (!this.strokes.length || this.pointer !== null) return
    this.undone.push(this.strokes.pop())
    this.publish()
  }
  redo() {
    if (!this.undone.length || this.pointer !== null) return
    this.strokes.push(this.undone.pop())
    this.publish()
  }
  publish() {
    this.undoButton.disabled = !this.strokes.length
    this.redoButton.disabled = !this.undone.length
    // Sample opaque ink. The faint stroke shown on top of the simulation
    // is only a drawing guide and must not change the mass of a stroke.
    this.paint(1)
    this.change(this.strokes.length ? this.canvas : null)
    this.paint(0.12)
  }
  paint(alpha = 0.82) {
    const c = this.ctx
    c.clearRect(0, 0, this.canvas.width, this.canvas.height)
    c.globalAlpha = alpha
    this.trace(c)
    document.getElementById('instruction').hidden = this.strokes.length !== 0
  }
  // Fit the finished vectors, not the pixels of a tiny raster mark.
  finish() {
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity
    for (const stroke of this.strokes) {
      for (const [x, y] of stroke) {
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
    }
    const w = right - left + this.lineWidth,
      h = bottom - top + this.lineWidth
    const scale = Math.min(1000 / w, 540 / h)
    const result = surface(w * scale, h * scale)
    const c = result.getContext('2d')
    c.scale(scale, scale)
    c.translate(this.lineWidth / 2 - left, this.lineWidth / 2 - top)
    this.trace(c)
    return result
  }
  trace(c) {
    c.lineWidth = this.lineWidth
    c.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-accent')
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (const points of this.strokes) {
      c.beginPath()
      if (points.length === 1) {
        // Browsers may discard a line whose endpoints coincide.
        c.fillStyle = c.strokeStyle
        c.arc(...points[0], c.lineWidth / 2, 0, Math.PI * 2)
        c.fill()
        continue
      }
      c.moveTo(...points[0])
      for (let i = 1; i < points.length - 1; i++) {
        const a = points[i],
          b = points[i + 1]
        c.quadraticCurveTo(...a, (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5)
      }
      c.lineTo(...points.at(-1))
      c.stroke()
    }
  }
}
