import test from 'node:test'
import assert from 'node:assert/strict'
import { m4 } from 'twgl.js'
import { View, drawingPlane } from '../src/view.js'
import { Formation } from '../src/geometry.js'
import { sculpt } from '../src/imprint.js'
import { pack, unpack } from '../src/keepsake.js'

test('zoom keeps the point under an off-centre cursor in view after orbiting', () => {
  const camera = new View()
  camera.still = true
  camera.turn(0.67, -0.29)
  camera.cursor = [-0.44, 0.25]
  const before = camera.update(0, 0, 1600, 900)
  camera.dive(3.5)
  const after = camera.update(0, 0, 1600, 900)
  const [x, y] = m4.transformPoint(after.uView, before.uFocus)
  assert.ok(Math.abs(x + 0.44) * 800 < 0.01 && Math.abs(y - 0.25) * 450 < 0.01)
  assert.ok(after.uScale < before.uScale / 3)
})

test('drawing positions match their 3D projection on portrait and short displays', () => {
  for (const [width, height, padWidth, ratio] of [
    [640, 320, 10, 2],
    [375, 812, 3.1, 3],
    [1280, 720, 10, 1]
  ]) {
    const camera = new View()
    camera.reset(4)
    camera.formWidth = padWidth
    camera.fixed = true
    const { uView } = camera.update(0, 0.01, width * ratio, height * ratio, height)
    const { unit } = drawingPlane(padWidth, width, height)
    const [x, y] = m4.transformPoint(uView, [padWidth / 2, 2.7, 0])
    const top = (height * (1 - y)) / 2
    const right = (width * (x + 1)) / 2
    const centre = height * (width < height ? 0.469 : 0.5)
    assert.ok(Math.abs(right - (width + padWidth * unit) / 2) < 0.1)
    assert.ok(Math.abs(top - (centre - 2.7 * unit)) < 0.1)
    assert.ok(top > 56 && top + unit * 5.4 < height - 58, 'the pad leaves room for tools')
  }
})

test('relief interpolates neighbouring depths and holds the edge at the image boundary', () => {
  const photo = new Formation(4, 5, 'Photograph')
  for (const [i, [u, v]] of [
    [0, 0],
    [1, 1],
    [0.5, 0.5],
    [0.75, 0.25]
  ].entries()) {
    photo.set(i, 0, 0, 0, 0, 1, 1, 1, 1, u, v, 1, 0)
  }
  sculpt(photo, { width: 2, height: 2, depth: new Float32Array([0, 0.25, 0.75, 1]) })
  const [far, near, centre, quarter] = photo.point.filter((_, i) => i % 4 === 2)
  assert.ok(far < 0 && near > 0)
  assert.ok(Math.abs(centre - (far + near) / 2) < 1e-6)
  assert.ok(Math.abs(quarter - (far * 0.75 + near * 0.25)) < 1e-6)
})

test('a portable scene preserves depth and colour together at full and reduced density', () => {
  const source = new Formation(1024, 5, 'Photograph')
  source.width = 8
  for (let i = 0; i < 1024; i++) {
    const u = (i + 0.5) / 1024
    source.set(i, 8 * u - 4, 0.25, u - 0.5, 0, 2 * u, 0, 1 - u, 0.9, u, 0.45, 1, 0)
  }
  const data = pack(source, 1024, 14.6)
  for (const limit of [1024, 128]) {
    const { form } = unpack(data, [], limit)
    assert.equal(form.point.length / 4, limit)
    const x = []
    for (let i = 0; i < limit * 4; i += 4) {
      x.push(form.point[i])
      const u = form.point[i] / 8 + 0.5
      assert.ok(Math.abs(form.paint[i] - 2 * u) < 0.0003)
      assert.ok(Math.abs(form.point[i + 2] - (u - 0.5)) < 0.0003)
      assert.ok(Math.abs(form.frame[i] - u) < 0.0003)
    }
    assert.ok(Math.min(...x) < -3.9 && Math.max(...x) > 3.9)
  }
})
