import { Formation, TAU, clamp, mix, randomStream, section, smooth } from './geometry.js'

const { cos, sin, abs, exp, pow, sqrt } = Math
// Longitudinal station, top, keel, half beam, lateral bend of spine.
const BODY = [
  [0, 0.35, 0.29, 0.08, 0.12],
  [0.008, 0.4, 0.16, 0.24, 0.13],
  [0.03, 0.43, -0.02, 0.43, 0.15],
  [0.085, 0.49, -0.315, 0.63, 0.19],
  [0.15, 0.68, -0.57, 0.755, 0.2],
  [0.225, 0.88, -0.79, 0.855, 0.21],
  [0.32, 1.02, -0.963, 0.92, 0.18],
  [0.41, 0.96, -0.99, 0.881, 0.13],
  [0.5, 0.78, -0.908, 0.771, 0.04],
  [0.6, 0.51, -0.74, 0.61, -0.1],
  [0.7, 0.305, -0.54, 0.423, -0.25],
  [0.8, 0.255, -0.33, 0.276, -0.38],
  [0.89, 0.38, -0.079, 0.162, -0.43],
  [0.957, 0.578, 0.21, 0.138, -0.4],
  [1, 0.765, 0.48, 0.151, -0.325]
]

const FLUKE = [
  [0, -0.32, 0.25],
  [0.085, -0.3, 0.44],
  [0.3, -0.26, 0.51],
  [0.53, -0.11, 0.54],
  [0.73, 0.106, 0.615],
  [0.9, 0.45, 0.798],
  [1, 0.944, 0.947]
]

// Span, leading edge, trailing edge, height, section depth.
const FLIPPER = [
  [0, -1.84, -0.87, -0.25, 0.142],
  [0.12, -1.72, -0.92, -0.51, 0.144],
  [0.32, -1.481, -0.696, -0.99, 0.104],
  [0.52, -1.164, -0.426, -1.464, 0.088],
  [0.76, -0.53, -0.01, -1.83, 0.068],
  [0.93, 0.16, 0.36, -1.987, 0.036],
  [1, 0.62, 0.63, -2.017, 0.01]
]

export function humpback(count) {
  const whale = new Formation(count, 0, 'Humpback')
  const random = randomStream(41747)
  for (let i = 0; i < count; i++) {
    const k = random()
    const fleck = random()
    if (k < 0.0075) {
      // A dense ring sits just proud of the flank behind the mouth.
      const side = random() < 0.5 ? -1 : 1
      const theta = random() * TAU,
        d = sqrt(random()) * 0.096
      const t = 0.24 + (cos(theta) * d) / 8.685
      const [top, bottom, width, zc] = section(BODY, t)
      const y = -0.174 + sin(theta) * d * 0.802
      const ny = (2 * y - top - bottom) / (top - bottom)
      const z = zc + side * (sqrt(1 - ny * ny) * width + 0.078)
      const light = 1 - smooth(0.004, 0.026, abs(d - 0.075))
      const dot = smooth(0.018, 0.0, Math.hypot(cos(theta) * d + 0.023, sin(theta) * d - 0.028))
      whale.set(
        i,
        t * 8.685 - 4.49,
        y,
        z,
        t,
        0.003 + light * 1.74 + dot * 2,
        0.008 + light * 0.8 + dot * 2,
        0.018 + light * 0.18 + dot * 2,
        0.51,
        0,
        ny,
        side,
        5
      )
    } else if (k < 0.733) {
      let t
      do {
        t = random()
      } while (random() > 0.22 + 0.78 * (1 - smooth(0.4, 0.99, t)))
      const [top, bottom, width, zc] = section(BODY, t)
      const x = -4.49 + t * 8.685
      const theta = random() * TAU
      const ny = cos(theta),
        nz = sin(theta)
      const slope =
        0.47 * smooth(0.81, 0.99, t) - 0.13 * smooth(0.35, 0.66, t) + 0.6 * smooth(0.14, 0.01, t)
      const mouth = 0.07 - 0.37 * smooth(0.02, 0.22, t) + 0.14 * smooth(0.21, 0.25, t)
      const lip = 1 - smooth(0.026, 0.102, abs(ny - mouth))
      const face = 1 - smooth(0.233, 0.289, t)
      const throat = 1 - smooth(0.34, 0.536, t)
      const pleat = pow(0.5 + 0.5 * sin(67 * theta + 2 * sin(9 * t) + 19 * t), 3)
      const gash = lip * face * (0.75 + 0.25 * random())
      const flecks = pow(0.5 + 0.5 * cos(86 * t + 4 * sin(theta * 18)) * sin(36 * theta + 10 * t), 6)
      const bumps = smooth(0.3, 0.9, ny) * face * flecks
      const lower = smooth(mouth + 0.06, mouth - 0.13, ny)
      const r = 1 - 0.044 * gash + bumps * 0.073 + lower * throat * (pleat - 0.3) * 0.02
      const y = mix(bottom, top, 0.5 + 0.5 * ny * r)
      const z = nz * width * r + zc
      const patch =
        0.2 * sin(12 * theta + 20 * t) * sin(54 * t + 5 * theta) + 0.12 * cos(45 * t - 15 * theta)
      const belly = smooth(-0.38, -0.81, ny + patch) * (0.33 + 0.67 * throat)
      const white = clamp(belly + throat * lower * (0.26 + pleat * 0.57) + pow(fleck, 26) * 0.32)
      const eye = Math.hypot((t - 0.24) * 8.68, y + 0.174)
      const eyeGlow = 1 - smooth(0, 0.026, abs(eye - 0.11))
      const pupil = smooth(0.074, 0.09, eye)
      const light = (0.98 + 0.1 * patch - 0.88 * gash + 0.72 * bumps + 0.4 * flecks) * pupil
      const dorsal = 0.5 + 0.5 * ny
      let R = mix(0.039 + 0.05 * dorsal, 0.67, white) * light + eyeGlow * 1.1
      let G = mix(0.25 + 0.12 * dorsal, 0.94, white) * light + eyeGlow * 0.56
      let B = mix(0.48 + 0.08 * dorsal, 1.08, white) * light + eyeGlow * 0.11
      whale.set(i, x, y, z, t, R, G, B, 1, -slope * ny, ny, nz, 0)
    } else if (k < 0.874) {
      const side = random() < 0.5 ? -1 : 1
      const f = 1 - pow(random(), 0.76)
      const [a, b, y, depth] = section(FLIPPER, f)
      const angle = random() * TAU
      const u = 0.5 + 0.5 * cos(angle)
      const tubercle = pow(0.5 + 0.5 * sin(f * 55 + sin(5 * f) * 2), 2)
      const x = mix(a - 0.088 * tubercle, b, u) + (side < 0 ? 0.42 * f : 0.46 * f * f)
      const h = y + sin(angle) * depth + (u - 0.5) * (0.16 + 0.3 * f) + (side < 0 ? 0.21 * f : 0)
      const z = 0.73 + 1.82 * f - 0.35 * f * f
      const pearl = smooth(0.02, 0.3, f + 0.04 * sin(32 * f)) + fleck * 0.13
      const white =
        (side < 0 ? 0.41 : 1) *
        clamp(
          pearl *
            (0.37 + 0.61 * smooth(0.3, -0.48, sin(angle)) + 0.6 * smooth(0.32, 0.1, u) + 0.16 * tubercle)
        )
      whale.set(
        i,
        x,
        h,
        z * side + 0.16,
        0.35,
        mix(0.035, 0.82, white),
        mix(0.31, 1, white),
        mix(0.55, 1.13, white),
        0.84,
        cos(angle),
        sin(angle) * 0.75,
        sin(angle) * 0.65 * side,
        side * (1 + f)
      )
    } else if (k < 0.988) {
      const side = random() < 0.5 ? -1 : 1
      const f = 1 - pow(random(), 0.76)
      const [a, b] = section(FLUKE, f)
      const angle = random() * TAU
      const u = 0.5 + 0.5 * cos(angle)
      const span = side * f * 1.69
      const x = 4.13 + mix(a, b + 0.04 * sin(f * 53), u)
      const y = 0.62 + (x - 4.13) * 0.39 + 0.17 * f * f + sin(angle) * 0.143 * (1 - f * 0.9)
      const white = clamp(
        0.1 +
          0.9 * smooth(0.02, -0.89, sin(angle)) +
          0.36 * smooth(0.85, 0.99, u) +
          0.23 * sin(15 * f + u * 6)
      )
      whale.set(
        i,
        x,
        y - span * 0.563,
        -0.34 + span * 0.826,
        1,
        mix(0.048, 0.68, white),
        mix(0.36, 0.91, white),
        mix(0.55, 1.05, white),
        0.9,
        -0.5 * sin(angle) + 0.52 * cos(angle),
        0.79 * sin(angle),
        0.56 * sin(angle),
        3
      )
    } else {
      const f = 1 - sqrt(random())
      const x = mix(1.17, 2.11, random()) * (1 - f) + (1.86 + 0.19 * sin(f * 2.8)) * f
      const z = (random() - 0.5) * 0.2 * (1 - f) - 0.222
      whale.set(
        i,
        x,
        0.293 + 0.3 * f - 0.133 * (x - 1.6),
        z,
        0.71,
        0.05,
        0.28,
        0.48,
        0.8,
        -0.1,
        0.3,
        Math.sign(z + 0.222),
        4
      )
    }
  }
  return whale
}
