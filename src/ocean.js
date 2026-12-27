import * as twgl from 'twgl.js'
import swimSource from './swim.glsl'
import animals from './animals.glsl'
import grid from './grid.glsl'
import schooling from './schooling.glsl'
import depositVertex from './deposit.vert.glsl'
import depositFragment from './deposit.frag.glsl'
import fishVertex from './fish.vert.glsl'
import fishFragment from './fish.frag.glsl'
import driftVertex from './drift.vert.glsl'
import driftFragment from './drift.frag.glsl'
import blurFragment from './blur.glsl'
import waterFragment from './water.glsl'
import displayFragment from './display.glsl'
import { randomStream } from './geometry.js'

const screenVertex = `#version 300 es
out vec2 vUv;
void main(){
  vUv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(vUv*2.-1.,0.,1.);
}`
const emptyFragment = `#version 300 es
precision highp float;
out vec4 color;
void main(){color=vec4(0.);}`

function attribute(gl, data, components = 4, usage = gl.STATIC_DRAW) {
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data, usage)
  return { buffer, numComponents: components }
}

function use(gl, program, uniforms, vao = null) {
  gl.useProgram(program.program)
  gl.bindVertexArray(vao)
  twgl.setUniforms(program, uniforms)
}

export class Ocean {
  constructor(gl, formation, software = false) {
    this.software = software
    this.gl = gl
    this.count = formation.point.length / 4
    this.hdr =
      !software &&
      !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    this.kind = formation.kind
    this.age = 10
    this.hasMask = false
    this.mask = twgl.createTexture(gl, {
      src: [255, 255, 255, 255],
      minMag: gl.LINEAR,
      wrap: gl.CLAMP_TO_EDGE,
      auto: false
    })
    this.video = twgl.createTexture(gl, {
      src: [0, 0, 0, 255],
      minMag: gl.LINEAR,
      wrap: gl.CLAMP_TO_EDGE,
      auto: false
    })
    this.start = true
    this.side = 0
    const seed = randomStream(13374)
    this.water = twgl.createProgramInfo(gl, [screenVertex, waterFragment])
    this.drift = twgl.createProgramInfo(gl, [driftVertex, driftFragment])
    this.blur = twgl.createProgramInfo(gl, [screenVertex, blurFragment])
    this.display = twgl.createProgramInfo(gl, [screenVertex, displayFragment])
    const swimVertex = swimSource
      .replace('/*FIELD*/', grid + '\n' + schooling)
      .replace('/*ANIMALS*/', animals)
    this.deposit = twgl.createProgramInfo(gl, [depositVertex.replace('/*GRID*/', grid), depositFragment])
    this.field = twgl.createFramebufferInfo(
      gl,
      [
        {
          internalFormat: this.hdr ? gl.RGBA16F : gl.RGBA8,
          format: gl.RGBA,
          type: this.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
          minMag: gl.LINEAR,
          wrap: gl.CLAMP_TO_EDGE
        }
      ],
      130 * 8,
      82 * 6
    )
    this.swim = twgl.createProgramInfo(gl, [swimVertex, emptyFragment], {
      transformFeedbackVaryings: ['nextPosition', 'nextVelocity', 'nextColor', 'nextHeading'],
      transformFeedbackMode: gl.SEPARATE_ATTRIBS
    })
    this.fish = twgl.createProgramInfo(gl, [fishVertex, fishFragment])
    this.noise = twgl.createTexture(gl, {
      width: 256,
      height: 256,
      internalFormat: gl.R8,
      format: gl.RED,
      type: gl.UNSIGNED_BYTE,
      wrap: gl.REPEAT,
      minMag: gl.LINEAR,
      auto: false,
      src: Uint8Array.from({ length: 256 ** 2 }, () => seed() * 256)
    })
    this.target = {
      aPoint: attribute(gl, formation.point),
      aPaint: attribute(gl, formation.paint),
      aFrame: attribute(gl, formation.frame)
    }
    const aSeed = attribute(gl, Float32Array.from({ length: this.count * 4 }, seed))
    const corners = attribute(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2)

    // Alternating buffers let the simulation feed rendering directly, without
    // copying the positions of the school back across the bus.
    this.states = Array.from({ length: 2 }, () => {
      const allocate = () => attribute(gl, this.count * 16, 4, gl.DYNAMIC_COPY)
      const values = {
        aPosition: allocate(),
        aVelocity: allocate(),
        aColor: allocate(),
        aHeading: allocate(),
        aSeed
      }
      const feedback = twgl.createTransformFeedback(gl, this.swim, {
        nextPosition: values.aPosition,
        nextVelocity: values.aVelocity,
        nextColor: values.aColor,
        nextHeading: values.aHeading
      })
      const input = twgl.createVAOFromBufferInfo(gl, this.swim, { attribs: { ...values, ...this.target } })
      const instances = { aCorner: corners }
      for (const [name, attr] of Object.entries(values)) instances[name] = { ...attr, divisor: 1 }
      const draw = twgl.createVAOFromBufferInfo(gl, this.fish, { attribs: software ? values : instances })
      const sample = twgl.createVAOFromBufferInfo(gl, this.deposit, { attribs: values })
      return { feedback, input, draw, sample }
    })
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.resize()
  }

  form(formation, transition = true) {
    const { gl } = this
    for (const [attribute, data] of [
      ['aPoint', formation.point],
      ['aPaint', formation.paint],
      ['aFrame', formation.frame]
    ]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.target[attribute].buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.kind = formation.kind
    if (transition) this.age = 0
  }

  mirror(video) {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.video)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
  }

  segment(frame) {
    const { gl } = this
    this.hasMask = !!frame
    if (!frame) return
    gl.bindTexture(gl.TEXTURE_2D, this.mask)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      frame.width,
      frame.height,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      frame.mask
    )
  }

  clearMirror() {
    const { gl } = this
    this.hasMask = false
    for (const tex of [this.video, this.mask]) {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    }
  }

  resize() {
    const { gl } = this
    const attachments = [
      {
        internalFormat: this.hdr ? gl.RGBA16F : gl.RGBA8,
        format: gl.RGBA,
        type: this.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
        minMag: gl.LINEAR,
        wrap: gl.CLAMP_TO_EDGE
      },
      { format: gl.DEPTH_COMPONENT16 }
    ]
    if (this.scene)
      twgl.resizeFramebufferInfo(gl, this.scene, attachments, gl.drawingBufferWidth, gl.drawingBufferHeight)
    else
      this.scene = twgl.createFramebufferInfo(
        gl,
        attachments,
        gl.drawingBufferWidth,
        gl.drawingBufferHeight
      )
    this.halos ??= []
    for (let i = 0; i < 5; i++) {
      const w = Math.max(1, gl.drawingBufferWidth >> (i + 1)),
        h = Math.max(1, gl.drawingBufferHeight >> (i + 1))
      if (this.halos[i]) twgl.resizeFramebufferInfo(gl, this.halos[i], [attachments[0]], w, h)
      else this.halos[i] = twgl.createFramebufferInfo(gl, [attachments[0]], w, h)
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Frame buffer unavailable')
    twgl.bindFramebufferInfo(gl, null)
  }

  draw(uniforms) {
    const { gl } = this
    uniforms.uNoise = this.noise
    uniforms.uSize = Math.pow(65536 / this.count, 0.432)
    uniforms.uKind = this.kind
    uniforms.uPoints = this.software
    this.age += uniforms.uStep
    uniforms.uAge = this.age
    uniforms.uVideo = this.video
    uniforms.uMask = this.mask
    uniforms.uMasked = this.hasMask
    uniforms.uStart = this.start
    const a = this.states[this.side],
      b = this.states[1 - this.side]
    uniforms.uPacked = !this.hdr
    twgl.bindFramebufferInfo(gl, this.field)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!this.start) {
      use(gl, this.deposit, uniforms, a.sample)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.drawArraysInstanced(gl.POINTS, 0, this.count, 2)
      gl.disable(gl.BLEND)
    }
    twgl.bindFramebufferInfo(gl, null)
    uniforms.uField = this.field.attachments[0]
    use(gl, this.swim, uniforms, a.input)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, b.feedback)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS, 0, this.count)
    gl.endTransformFeedback()
    gl.disable(gl.RASTERIZER_DISCARD)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
    this.start = false
    this.side = 1 - this.side

    // On software WebGL, reuse the first bloom target as a half-resolution
    // water surface. It is no longer needed by the time bloom starts.
    const water = this.software ? this.halos[0] : this.scene
    twgl.bindFramebufferInfo(gl, water)
    use(gl, this.water, uniforms)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (this.software) {
      twgl.bindFramebufferInfo(gl, this.scene)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, water.framebuffer)
      gl.blitFramebuffer(
        0,
        0,
        water.width,
        water.height,
        0,
        0,
        this.scene.width,
        this.scene.height,
        gl.COLOR_BUFFER_BIT,
        gl.LINEAR
      )
    }
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    if (uniforms.showFish) {
      use(gl, this.fish, uniforms, b.draw)
      if (this.software) gl.drawArrays(gl.POINTS, 0, this.count)
      else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count)
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    gl.depthMask(false)
    use(gl, this.drift, uniforms)
    gl.drawArrays(gl.POINTS, 0, Math.min(this.count, 16240))
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)

    let source = this.scene
    for (let i = 0; i < this.halos.length; i++) {
      twgl.bindFramebufferInfo(gl, this.halos[i])
      use(gl, this.blur, { uSource: source.attachments[0], uTexel: [1 / source.width, 1 / source.height] })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      source = this.halos[i]
      uniforms['uHalo' + i] = source.attachments[0]
    }
    twgl.bindFramebufferInfo(gl, null)
    uniforms.uScene = this.scene.attachments[0]
    use(gl, this.display, uniforms)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
