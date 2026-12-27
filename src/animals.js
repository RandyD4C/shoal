import { Formation, TAU, section, randomStream, mix, smooth, clamp } from './geometry.js'

const { sin, cos, sqrt, pow, abs, exp } = Math

// The cap, luminous radial canals, oral arms and fishing tentacles all
// share one rim. Their distances from it control the lag in each pulse.
export function nettle(count) {
  const form = new Formation(count, 2, 'Sea nettle')
  const rand = randomStream(3263)
  for (let i = 0; i < count; i++) {
    const k = rand(),
      a = rand() * TAU
    const s = sin(a),
      c = cos(a)
    if (k < 0.42) {
      const u = k < 0.06 ? 0.973 + 0.027 * rand() : (Math.acos(1 - rand()) * 2) / Math.PI
      const angle = u * 1.694
      const ridge = 0.5 + 0.5 * cos(a * 20 + 0.17 * sin(8 * u + a * 7))
      const canal = pow(ridge, 12)
      const skirt = smooth(0.7, 0.99, u)
      const r = sin(angle) * (1.76 + 0.05 * ridge) + 0.16 * skirt
      const edge = 0.18 * sin(10 * a) + 0.055 * sin(40 * a) - 0.06 * ridge
      const y = 1.49 * cos(angle) + skirt * edge
      const heat = 0.14 + 0.21 * rand() + 0.49 * canal + 0.36 * skirt + 0.45 * (1 - u)
      const white = smooth(0.65, 1.1, heat)
      form.set(
        i,
        r * c,
        y,
        r * s,
        u,
        1.17 * heat + 0.3,
        0.08 + 0.32 * heat + 0.38 * white,
        0.1 + 0.19 * heat + 0.31 * white,
        0.91,
        sin(angle) * c,
        cos(angle),
        sin(angle) * s,
        0
      )
    } else if (k < 0.54) {
      // Eight loops below the translucent hood.
      const loop = (Math.floor(rand() * 8) * TAU) / 8
      const r = 0.72 + 0.53 * sin(a) + 0.22 * rand()
      const phi = loop + 0.215 * c
      const y = 0.82 - r * r * 0.37 + 0.23 * sin(4 * a) + rand() * 0.23
      form.set(
        i,
        r * cos(phi),
        y,
        r * sin(phi),
        r / 1.8,
        1.79,
        0.78 + 0.38 * rand(),
        0.32,
        0.97,
        c,
        0.8,
        s,
        1
      )
    } else if (k < 0.793) {
      const arm = Math.floor(rand() * 6)
      const angle = (arm * TAU) / 6
      const f = rand()
      const length = f * (2.15 + 1.94 * (0.5 + 0.5 * cos(arm * 13.9)))
      const phi = angle + length * 0.88
      const wave = length * 6.8 + angle
      const radius = (0.57 + 0.22 * cos(wave + angle)) * (1 - 0.22 * f)
      const curve = 0.29 + 0.17 * sin(11 * wave + 0.52 * sin(a))
      const u = rand() - 0.5
      const tx = cos(phi) * radius + cos(wave) * curve * u * 2
      const tz = sin(phi) * radius + sin(wave) * curve * u * 2
      const light = 0.68 + 0.32 * cos(wave) + rand() * 0.2
      form.set(
        i,
        tx,
        0.13 - length,
        tz,
        length / 6.2,
        1.32 * light,
        0.43 * light + 0.064,
        0.136 + 0.27 * f,
        0.864 - 0.32 * f,
        cos(wave),
        0.36,
        sin(wave),
        2 + arm * 0.07
      )
    } else {
      // Fixed strand phases preserve silky continuous filaments as they move.
      const strand = Math.floor(rand() * 44)
      const phi = (strand * TAU) / 44
      const f = rand()
      const len = f * (2.82 + 3.51 * (0.5 + 0.5 * cos(10.244 * strand)))
      const angle = phi + 0.27 * sin(len * 1.7 + phi * 2.6)
      const width = (1.75 + 0.09 * sin(strand * 3.7)) * (1 - 0.49 * f)
      const x = cos(angle) * width + 0.173 * sin(len * 2.07 + phi * 5)
      const z = sin(angle) * width + 0.19 * sin(len * 2.52 + 0.4 * strand)
      const end = smooth(0.68, 1, f)
      const trail = smooth(0.29, 0.87, f)
      const frost = strand % 4 === 1
      const r = frost ? 0.4 + 0.52 * (1 - f) : 1.36 - 0.59 * trail
      const b = frost ? 0.67 + 0.8 * trail : 0.193 + 0.53 * trail
      form.set(
        i,
        x,
        -0.139 - len,
        z,
        len / 6.2,
        r,
        (frost ? 0.72 : 0.31) + 0.4 * end,
        b + 0.26 * end,
        0.55 + 0.23 * end,
        cos(phi),
        0.22,
        sin(phi),
        3 + strand / 44
      )
    }
  }
  return form
}

const WING = [
  // Distance from centre, leading edge, trailing edge, half thickness.
  [0, 1.61, -1.92, 0.51],
  [0.15, 1.76, -1.62, 0.46],
  [0.23, 1.74, -1.42, 0.324],
  [0.36, 1.45, -1.14, 0.195],
  [0.54, 1.05, -0.88, 0.155],
  [0.78, 0.47, -0.674, 0.116],
  [0.91, 0.045, -0.657, 0.077],
  [1, -0.527, -0.532, 0.008]
]
export function manta(count) {
  const form = new Formation(count, 1, 'Manta ray')
  const rand = randomStream(9381)
  for (let i = 0; i < count; i++) {
    const k = rand(),
      side = rand() < 0.5 ? -1 : 1,
      t = rand()
    if (k < 0.865) {
      const f = 1 - pow(1 - t, 0.74)
      const [front, back, thick] = section(WING, f)
      const a = rand() * TAU
      const u = 0.5 + 0.5 * cos(a)
      const z = mix(back, front, u)
      const y = sin(a) * thick + 0.18 * cos(3.14 * (u - 0.61)) * f
      const x = 4.92 * f * side
      const near = smooth(0.27, 0.24, abs(f - 0.16) + abs(u - 0.84) * 0.51)
      const shoulder = smooth(
        0.011,
        0.062,
        0.112 - abs(0.54 - u + 0.155 * cos(f * 12 + 0.7)) - 0.29 * abs(f - 0.28)
      )
      const border = smooth(0.915, 1, u) + 0.48 * smooth(0.19, 0.01, u)
      const spot = pow(0.5 + 0.5 * sin(f * 236 + 14 * cos(u * 12)) * sin(u * 55 + sin(f * 23)), 12)
      const star = 0.75 * spot * (1 - near)
      const mask = clamp(border * 0.69 + shoulder * 0.82 + star + 0.05 * rand() + 0.06 * sin(68 * f * u))
      const stripe = sin(a) > 0 ? mask : 0.85 - 0.69 * star - 0.26 * smooth(0.68, 1, f)
      const eye = Math.hypot(0.944 - abs(x), z - 1.622)
      const amber = 1 - smooth(0.012, 0.048, abs(eye - 0.103))
      const pupil = smooth(0.066, 0.084, eye)
      form.set(
        i,
        x,
        y,
        z,
        f,
        (0.072 + stripe * 0.65) * pupil + amber,
        (0.158 + stripe * 0.706) * pupil + amber * 0.51,
        (0.4 + stripe * 0.642) * pupil,
        0.98,
        side * (f * 0.24),
        sin(a),
        0.52 * cos(a),
        0
      )
    } else if (k < 0.927) {
      const phi = rand() * TAU
      const z = 1.32 + 1.16 * t
      const height = 0.25 - 0.137 * t
      const x = side * (0.71 + 0.22 * sin(t * 3.9) + 0.26 * cos(phi) * (1 - t * 0.51))
      const y = -0.25 * sin(3.9 * t) + height * sin(phi)
      const w = 0.78 * (0.5 + 0.5 * cos(phi + 3.1)) + 0.21
      form.set(
        i,
        x,
        y,
        z,
        abs(x) / 4.92,
        0.16 + w * 0.65,
        0.235 + w * 0.71,
        0.51 + w * 0.51,
        0.98,
        side * cos(phi),
        sin(phi),
        0.13,
        1
      )
    } else if (k < 0.989) {
      const a = rand() * TAU
      const w = 0.017 + 0.085 * pow(1 - t, 4)
      form.set(
        i,
        w * cos(a),
        w * sin(a),
        -1.48 - 4.24 * t,
        t,
        0.145,
        0.35,
        0.68,
        0.727,
        cos(a),
        sin(a),
        0.23,
        2
      )
    } else {
      const f = 1 - sqrt(t)
      const z = mix(-1.86, -0.86, rand()) * (1 - f) - f * 1.87
      form.set(
        i,
        0.04 * side * (1 - f),
        0.18 + 0.425 * f,
        z,
        0,
        0.083,
        0.27,
        0.47,
        0.82,
        side,
        0.27,
        0.42,
        3
      )
    }
  }
  return form
}

const KOI = [
  // Vertebral distance from mouth, half-width and height.
  [0, 0.138, 0.067],
  [0.12, 0.29, 0.193],
  [0.4, 0.427, 0.372],
  [0.72, 0.496, 0.508],
  [1.14, 0.535, 0.58],
  [1.56, 0.49, 0.56],
  [2.14, 0.347, 0.43],
  [2.76, 0.17, 0.25],
  [3.18, 0.107, 0.15],
  [3.42, 0.093, 0.126]
]

export function koi(count) {
  const form = new Formation(count, 3, 'Twin koi')
  const random = randomStream(1301)
  for (let i = 0; i < count; i++) {
    const k = random()
    const side = i % 2 === 0 ? 1 : -1
    const a = random() * TAU,
      sn = sin(a),
      cs = cos(a)
    const sign = sn > 0 ? 1 : -1
    const f = random()
    if (k < 0.626) {
      const s = 3.42 * (1 - pow(1 - f, 1.35))
      const [w, h] = section(KOI, s)
      const y = w * sn,
        z = h * cs
      const grain = 0.22 * sin(a * 6.5 + 13 * s) + 0.133 * sin(18 * s + 7 * cos(7 * a))
      const pattern =
        sin(6.6 * s + 0.85 * cos(a * 2.6) + 2.8 * side) + 0.56 * cos(4.4 * s + 3.7 * a) + grain
      const red = smooth(-0.12, 0.28, pattern) + 0.17 * random()
      const lacquer = clamp(red)
      const ochre = 0.14 + 0.36 * smooth(-0.8, 0.38, sn)
      const cream = 0.88 + 0.12 * random()
      let r, g, b
      if (side > 0) {
        r = mix(cream, 1.53, lacquer)
        g = mix(cream, ochre, lacquer)
        b = mix(cream, 0.033, lacquer)
      } else {
        const indigo = smooth(0.37, 0.02, pattern - 0.5 * sn)
        const flame = smooth(0.82, 1, pattern)
        r = mix(cream, 0.024, indigo) + 1.05 * flame
        g = mix(cream, 0.095, indigo) - 0.64 * flame
        b = mix(cream, 0.217, indigo) - 0.78 * flame
      }
      const lens = Math.hypot(s - 0.366, cs * 0.414 - 0.154)
      const ring = 1 - smooth(0.015, 0.043, abs(lens - 0.089))
      const pupil = smooth(0.069, 0.089, lens)
      form.set(
        i,
        s,
        y,
        z,
        s,
        r * pupil + ring * 1.62,
        g * pupil + ring * 0.69,
        b * pupil + ring * 0.08,
        0.77,
        -0.3 * cos(s),
        sn,
        cs,
        side
      )
    } else if (k < 0.812) {
      const u = random(),
        ray = (Math.floor(u * 21) + 0.5) / 21
      const v = mix(0.023, 0.925, 0.69 * ray + 0.31 * u)
      const end = 3.17 + 1.39 + 1.28 * v - 0.605 * v * v * v + 0.123 * sin(v * 8)
      const s = mix(3.19, end, f)
      const y = sign * (0.047 + 0.925 * v * pow(f, 1.13))
      const z = 0.085 * cos(a * 3) + 0.23 * f * cos(v * 5 + f * 2.4)
      const high = pow(0.5 + 0.5 * cos(171 * u), 3)
      const light = 0.51 + 0.43 * high + 0.18 * f
      form.set(
        i,
        s,
        y,
        z,
        s,
        (side > 0 ? 1.57 : 0.97) * light,
        (side > 0 ? 0.55 + 0.31 * f : 0.94) * light,
        (side > 0 ? 0.073 + 0.68 * f : 1.13) * light,
        0.65,
        0.053,
        sign * v,
        0.96,
        side * 2
      )
    } else if (k < 0.953) {
      const u = random()
      const s = 0.836 + f * (1.34 + 0.51 * cos(u * 2.1)) + 0.316 * u
      const y = sign * (0.35 + (0.21 + 0.57 * u) * sin(f * 2.17))
      const z = -0.118 + 0.09 * sin(57 * u) + 0.18 * f * cos(5 * u)
      const light = 0.78 + 0.146 * cos(74 * u)
      form.set(
        i,
        s,
        y,
        z,
        s,
        light * (side > 0 ? 1.16 : 0.85),
        light * (side > 0 ? 0.73 : 0.97),
        light * (side > 0 ? 0.413 : 1.03),
        0.68,
        0.0,
        0.43 * sign,
        0.78,
        side * 3
      )
    } else if (k < 0.991) {
      const s = 1.03 + 1.84 * f
      const [, h] = section(KOI, s)
      form.set(
        i,
        s,
        0.043 * cs,
        h + 0.265 * random() * sin(Math.PI * f),
        s,
        side > 0 ? 1.23 : 0.25,
        side > 0 ? 0.51 : 0.46,
        side > 0 ? 0.12 : 0.539,
        0.58,
        0,
        cs,
        0.74,
        side * 4
      )
    } else {
      const s = 0.066 + 0.47 * f
      form.set(
        i,
        s,
        sign * (0.149 + 0.44 * sin(f * 1.87)),
        0.083 * sin(f * 6),
        s,
        1.17,
        0.764,
        0.26,
        0.47,
        0,
        sign,
        0.54,
        side * 5
      )
    }
  }
  return form
}
