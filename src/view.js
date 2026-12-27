import { m4, v3 } from 'twgl.js'
import { clamp } from './geometry.js'

const FOV = Math.PI * 0.213
const flatRange = (w, aspect) => Math.max(11.22, (1.872 * w) / aspect)
// Map the 2D drawing pad to its 3D plane. The two must stay aligned even
// when a short window would put the top and bottom tools over the pad.
export function drawingPlane(w, width, height) {
  const aspect = width / height
  const visible = Math.max(72, height * (aspect < 0.88 ? 0.938 : 1) - 164)
  const focal = height / (2 * Math.tan(FOV / 2))
  const range = Math.max(flatRange(w, aspect), (5.4 * focal) / visible)
  return { range, unit: focal / range }
}
const point = (event) => [event.clientX, event.clientY]
const neutral = (kind) => (kind === 0 ? [-0.44, -0.17] : kind === 1 ? [-0.46, 0.665] : [0, 0])

export class View {
  kind = 0
  formWidth = 10
  roll = 0
  range = 0
  focus = [0, 0, 0]
  ray = [0, 0, -1]
  pulse = [0, 0, 0]
  cursor = [0, 0]
  hover = 0
  held = false
  beat = 0
  hold = 0
  since = 10
  release = 10
  pointers = new Map()
  pan = [0, 0]
  zoom = 1
  yaw = -0.44
  pitch = -0.17
  still = false
  fixed = false
  textSpace = null
  dirty = false

  constructor() {
    this.reset(0)
  }

  reset(kind = this.kind) {
    this.kind = kind
    this.angles = neutral(kind)
    this.revealStart = -Infinity
    this.targetZoom = 1
    this.anchor = [0, 0]
    this.dirty = false
    this.clear()
  }

  clear() {
    this.pointers.clear()
    this.pressed = false
    this.held = false
    this.hover = 0
    this.orbit = false
    this.beat = 0
    this.hold = 0
    this.release = 10
    this.since = 10
  }

  // A gesture takes over at the exact camera angle being displayed.
  takeControl() {
    if (this.dirty) return
    this.dirty = true
    if (this.displayed) {
      this.angles = [...this.displayed]
      ;[this.yaw, this.pitch] = this.angles
    }
    this.drift = 0
  }

  turn(dx, dy) {
    this.takeControl()
    this.angles[0] -= dx
    this.angles[1] = clamp(this.angles[1] + dy, -1.32, 1.32)
    this.hover = 0
  }

  dive(ratio) {
    this.takeControl()
    const from = this.targetZoom
    const to = clamp(from * ratio, 0.7, 8)
    // Keep wide views centred. Only the part of the dolly above 1x
    // accumulates a pointer offset. Repeated in/out cycles cannot drift.
    const previous = Math.max(0, 1 - 1 / from),
      next = Math.max(0, 1 - 1 / to)
    if (next > previous) {
      for (let i = 0; i < 2; i++) this.anchor[i] += this.cursor[i] * (next - previous)
    } else if (previous > 0) {
      this.anchor = this.anchor.map((v) => (v * next) / previous)
    }
    this.targetZoom = to
    this.hover = 0
  }

  press() {
    this.held = true
    this.pressed = true
    this.beat = 0
    this.release = 10
  }

  lift() {
    if (this.held && this.beat > 0.47) this.release = 0
    this.held = false
    this.hover = 0
  }

  fitText(top, bottom, height) {
    const offset = (top + bottom) / height - 1
    const range = (4.8 * height) / (2 * Math.tan(FOV / 2) * Math.max(70, bottom - top))
    this.textSpace = { offset, range }
  }

  update(time, dt, width, height, cssHeight = height) {
    const ease = this.still || this.fixed ? 1 : 1 - Math.exp(-dt * 9)
    this.yaw += (this.angles[0] - this.yaw) * ease
    this.pitch += (this.angles[1] - this.pitch) * ease
    this.zoom += (this.targetZoom - this.zoom) * ease
    this.pan = this.pan.map((v, i) => v + (this.anchor[i] - v) * ease)
    const auto = this.fixed || this.still || this.dirty || this.kind === 6 ? 0 : 1
    this.drift ??= auto
    if (this.fixed || this.kind === 6) this.drift = 0
    else if (!this.still) this.drift += (auto - this.drift) * ease * 0.55
    const flat = this.kind >= 4
    // Briefly show both sides of a newly inferred relief. One smooth arc,
    // interrupted immediately if the viewer takes control.
    const phase = clamp((time - this.revealStart) / 5.8) * Math.PI
    const reveal = -0.62 * Math.sin(2 * phase) * Math.sin(phase)
    const yaw =
      this.yaw +
      this.drift * (flat ? reveal + 0.122 * Math.sin(time * 0.62) : 0.196 * Math.sin(time * 0.206 + 0.28))
    const pitch =
      this.pitch +
      this.drift * (flat ? 0.035 * Math.cos(0.45 * time) : 0.083 * Math.cos(0.35 * time + 1.46))
    this.displayed = [yaw, pitch]
    const aspect = width / height
    const portrait = clamp((1.08 - aspect) / 0.57)
    const rollTarget = flat ? 0 : portrait * (this.kind === 2 ? 0.895 : this.kind === 1 ? 0.955 : 1.06)
    const blend = this.fixed || this.still || !this.range ? 1 : 1 - Math.exp(-dt * 4.6)
    this.roll += (rollTarget - this.roll) * blend
    const uprightRange = Math.max(15.45, 11.82 / aspect)
    const wideRange = flatRange(10, aspect)
    const targetRange = this.fixed
      ? drawingPlane(this.formWidth, cssHeight * aspect, cssHeight).range
      : flat
        ? Math.max(this.textSpace?.range ?? 0, flatRange(this.formWidth, aspect))
        : wideRange + portrait * (uprightRange - wideRange)
    this.range += (targetRange - this.range) * blend
    const range = this.range,
      distance = range / this.zoom
    const eye = [
      Math.sin(yaw) * Math.cos(pitch) * distance,
      Math.sin(pitch) * distance,
      Math.cos(yaw) * Math.cos(pitch) * distance
    ]
    const view = m4.lookAt(eye, [0, 0, 0], [0, 1, 0])
    m4.rotateZ(view, this.roll, view)
    const right = view.subarray(0, 3),
      up = view.subarray(4, 7)
    const projection = m4.perspective(FOV, aspect, 0.035, Math.max(100, range + 30))
    const plane = ([x, y], d) =>
      v3.add(v3.mulScalar(right, (x * d) / projection[0]), v3.mulScalar(up, (y * d) / projection[5]))
    const offset = this.textSpace?.offset ?? (aspect < 0.88 ? -0.062 : 0)
    const origin = plane([this.pan[0], this.pan[1] + offset / this.zoom], range)
    const camera = v3.add(eye, origin)
    m4.setTranslation(view, camera, view)
    this.focus = v3.add(origin, plane(this.cursor, distance))
    this.ray = v3.normalize(v3.subtract(this.focus, camera))
    if (this.pressed) {
      this.pressed = false
      this.pulse = this.focus
      this.since = 0
    }
    if (!this.held) this.hover *= Math.exp(-dt * 3.85)
    this.since += dt
    this.release += dt
    this.beat = this.held ? this.beat + dt : 0
    this.hold += ((this.held ? 1 : 0) - this.hold) * (1 - Math.exp(-dt * 4.7))
    return {
      uView: m4.multiply(projection, m4.inverse(view)),
      uEye: camera,
      uScale: distance,
      uRight: right,
      uUp: up,
      uResolution: [width, height],
      uPixels: height * 0.5 * projection[5],
      uSize: 1,
      uTime: time,
      uStep: dt,
      uFocus: this.focus,
      uRay: this.ray,
      uHover: this.hover,
      uHold: this.hold,
      uBeat: this.beat,
      uPulse: this.pulse,
      uPulseTime: this.since,
      uRelease: this.release
    }
  }

  bind(canvas, interact) {
    const move = (e) => {
      this.cursor = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]
      this.hover = 1
      const old = this.pointers.get(e.pointerId)
      if (!old) return
      const now = point(e)
      if (this.pointers.size === 2) {
        const other = Array.from(this.pointers.values()).find((p) => p !== old)
        const dist = (p) => Math.max(8, Math.hypot(p[0] - other[0], p[1] - other[1]))
        this.cursor = [(other[0] + now[0]) / innerWidth - 1, 1 - (other[1] + now[1]) / innerHeight]
        this.dive(dist(now) / dist(old))
        this.turn((now[0] - old[0]) * 0.004, (now[1] - old[1]) * 0.004)
      } else if (this.orbit) {
        this.turn((now[0] - old[0]) * 0.007, (now[1] - old[1]) * 0.007)
      }
      this.pointers.set(e.pointerId, now)
    }
    canvas.onpointermove = move
    canvas.onpointerdown = (e) => {
      if (e.button === 1 || this.pointers.size === 2) return
      move(e)
      if (!interact('press', e)) {
        this.hover = 0
        return
      }
      this.pointers.set(e.pointerId, point(e))
      canvas.setPointerCapture(e.pointerId)
      this.orbit = e.button === 2 || e.shiftKey || this.pointers.size > 1
      if (this.orbit) {
        this.held = this.pressed = false
        this.hover = 0
      } else this.press()
    }
    canvas.onlostpointercapture = (e) => {
      this.pointers.delete(e.pointerId)
      this.lift()
      if (!this.pointers.size) this.orbit = false
    }
    canvas.onpointerleave = () => {
      this.hover = 0
    }
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onwheel = (e) => {
      e.preventDefault()
      if (!interact('wheel')) return
      this.cursor = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1)
      this.dive(Math.exp(-delta * (e.ctrlKey ? 0.009 : 0.00118)))
    }
    window.addEventListener('blur', () => this.clear())
  }
}
