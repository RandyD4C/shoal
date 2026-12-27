// Environmental effects only. A changing band of water noise follows
// the viewer, and each pulse excites a different cloud of small bubbles.
export class Acoustics {
  enabled = false
  #context
  #nextBubble = 0
  #lastUpdate = 0
  #speed = 0

  #open() {
    const ctx = (this.#context = new AudioContext())
    const gain = (this.master = ctx.createGain())
    gain.gain.value = 0
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.ratio.value = 5
    gain.connect(limiter).connect(ctx.destination)
    const reverb = (this.reverb = ctx.createConvolver())
    const impulse = ctx.createBuffer(2, Math.floor(2.35 * ctx.sampleRate), ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const a = impulse.getChannelData(channel)
      for (let i = 0; i < a.length; i++) a[i] = (Math.random() - 0.5) * Math.pow(1 - i / a.length, 3)
    }
    reverb.buffer = impulse
    const wet = ctx.createGain()
    wet.gain.value = 0.48
    reverb.connect(wet).connect(gain)

    const noise = ctx.createBuffer(2, ctx.sampleRate * 7, ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const a = noise.getChannelData(channel)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    }
    const sea = ctx.createBufferSource()
    sea.buffer = noise
    sea.loop = true
    const high = ctx.createBiquadFilter()
    high.type = 'highpass'
    high.frequency.value = 38
    const low = (this.low = ctx.createBiquadFilter())
    low.type = 'lowpass'
    low.frequency.value = 206
    low.Q.value = 0.2
    const wash = (this.wash = ctx.createGain())
    wash.gain.value = 0.38
    sea.connect(high).connect(low).connect(wash).connect(gain)
    sea.start()
    const resonance = (this.surge = ctx.createBiquadFilter())
    resonance.type = 'bandpass'
    resonance.frequency.value = 90
    resonance.Q.value = 2
    const wind = (this.wind = ctx.createGain())
    wind.gain.value = 0
    const pan = (this.pan = ctx.createStereoPanner())
    sea.connect(resonance).connect(wind).connect(pan).connect(gain)
    wind.connect(reverb)
  }

  async toggle() {
    if (!this.#context) this.#open()
    const ctx = this.#context
    if (!this.enabled) await ctx.resume()
    this.enabled = !this.enabled
    this.master.gain.setTargetAtTime(this.enabled ? 0.76 : 0, ctx.currentTime, 0.045)
    if (!this.enabled)
      setTimeout(() => {
        if (!this.enabled) ctx.suspend()
      }, 310)
    else this.bubbles(0, 8)
    return this.enabled
  }

  #bubble(time, x, radius, level) {
    const ctx = this.#context,
      source = ctx.createOscillator()
    const g = ctx.createGain(),
      pan = ctx.createStereoPanner()
    const hz = 3.26 / radius,
      d = 0.047 + (0.14 * radius) / 0.01
    pan.pan.value = Math.min(1, Math.max(-1, x))
    source.frequency.setValueAtTime(hz, time)
    source.frequency.exponentialRampToValueAtTime(hz * 1.27, time + d * 0.37)
    g.gain.setValueAtTime(0, time)
    g.gain.linearRampToValueAtTime(level, time + 0.005)
    g.gain.exponentialRampToValueAtTime(0.00005, time + d)
    source.connect(g).connect(pan).connect(this.master)
    pan.connect(this.reverb)
    source.start(time)
    source.stop(time + d + 0.03)
  }

  bubbles(x = 0, count = 14) {
    if (!this.enabled) return
    const t = this.#context.currentTime
    for (let i = 0; i < count; i++) {
      const dt = Math.random() ** 2 * 0.628
      this.#bubble(
        t + dt,
        x + (Math.random() - 0.5) * 0.46,
        0.003 + Math.random() * 0.011,
        0.007 + 0.022 * Math.random()
      )
    }
    this.#speed = 1
  }

  update(view, paused) {
    if (!this.enabled) return
    const t = this.#context.currentTime
    if (t - this.#lastUpdate < 0.038) return
    this.#lastUpdate = t
    this.#speed *= 0.91
    const motion = paused
      ? 0
      : Math.max(view.hold, Math.exp(-view.since * 2), this.#speed, Math.exp(-view.release * 2))
    this.pan.pan.setTargetAtTime(view.cursor[0] * 0.68, t, 0.13)
    this.low.frequency.setTargetAtTime(147 + 54 * Math.sin(t * 0.65) + motion * 262, t, 0.25)
    this.wash.gain.setTargetAtTime(
      paused ? 0.096 : 0.41 + 0.077 * Math.sin(0.48 * t) + motion * 0.12,
      t,
      0.23
    )
    this.surge.frequency.setTargetAtTime(56 + motion * (345 + 151 * Math.cos(t * 1.13)), t, 0.071)
    this.wind.gain.setTargetAtTime(motion * 1.26, t, 0.17)
    if (this.#nextBubble < t && !paused) {
      this.#nextBubble = t + (0.32 + Math.random() * 2.1) / (1 + motion * 16)
      this.#bubble(t, Math.random() * 1.75 - 0.875, 0.0034 + Math.random() * 0.007, 0.008 + 0.012 * motion)
    }
  }
}
