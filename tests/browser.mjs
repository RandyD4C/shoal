// A normal, offline file:// launch with a disposable browser profile.
// The media device is synthetic. No camera or microphone is accessed.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { unpack } from '../src/keepsake.js'

const browser = await chromium.launch({
  channel: process.env.SHOAL_BROWSER || 'chrome',
  args: ['--enable-gpu', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
})
const directory = await mkdtemp(join(tmpdir(), 'Shoal offline '))
const playerPath = join(directory, 'My work.html')
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 600 },
    offline: true,
    acceptDownloads: true
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('Network request ' + r.url().slice(0, 120))
  })
  const element = (id) => page.locator('#' + id)
  const click = (id) => element(id).click()
  const press = (key) => page.keyboard.press(key)
  const checkName = async (name) => assert.equal(await element('name').textContent(), name)
  async function save(which) {
    await click('save')
    const download = page.waitForEvent('download')
    await click(which)
    return download
  }
  async function checkGL() {
    assert.equal(await element('error').isVisible(), false, await element('error').textContent())
    assert.equal(
      await page.evaluate(() => document.getElementById('water').getContext('webgl2').getError()),
      0
    )
    assert.deepEqual(errors, [])
  }
  await page.goto(new URL('../Shoal.html', import.meta.url).href)
  await checkGL()
  // Change selection while paused to request a settled frame. Pausing
  // during a transition deliberately freezes the intermediate shape.
  await press('p')
  await press('ArrowRight')
  await checkName('Sea nettle')

  // Validate a real capture. A blank default framebuffer is a failure even
  // when compilation and the PNG encoder both report success.
  const shot = await save('photo')
  const png = await readFile(await shot.path())
  const coverage = await page.evaluate(async (data) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const c = document.createElement('canvas')
    c.width = 160
    c.height = 100
    const ctx = c.getContext('2d')
    ctx.drawImage(image, 0, 0, c.width, c.height)
    const pixels = ctx.getImageData(0, 0, c.width, c.height).data
    // Count warm pixels to distinguish the animal from the blue water.
    let warm = 0
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 120 && pixels[i] > pixels[i + 2]) warm++
    return warm / (pixels.length / 4)
  }, png.toString('base64'))
  assert.ok(coverage > 0.002, 'the selected formation should be visible in a saved frame')
  console.log('✓ Offline launch, navigation and rendered PNG')

  await press('d')
  const pad = await element('sketch').boundingBox()
  // Even a single tap must deposit ink, without any pointer movement.
  await page.mouse.click(pad.x + 54, pad.y + 32)
  await click('undo')
  assert.equal(await element('done').isDisabled(), true)
  await click('redo')
  assert.equal(await element('done').isEnabled(), true)
  await click('undo')
  await page.mouse.move(pad.x + 20, pad.y + 30)
  await page.mouse.down()
  await page.mouse.move(pad.x + pad.width * 0.68, pad.y + pad.height * 0.73, { steps: 10 })
  await page.mouse.up()
  await click('undo')
  assert.equal(await element('done').isDisabled(), true)
  await click('redo')
  await click('done')
  await checkName('Sketch')
  await press('t')
  await element('entry').fill('North')
  await press('Escape')
  await checkName('Sketch')
  await press('t')
  await element('entry').fill('South')
  await press('Enter')
  await checkName('Lettering')
  await press('ArrowLeft')
  await press('ArrowRight')
  await checkName('Lettering')
  console.log('✓ Draw, undo, redo, cancel, edit and revisit')

  // Transform a locally rendered frame. Some browsers can run WebGL but
  // block WebAssembly in a local worker. A flat fallback must fail this test.
  await element('file').setInputFiles({ name: 'private-source-74.png', mimeType: 'image/png', buffer: png })
  await page.waitForFunction(() => document.getElementById('name').textContent === 'Photograph')
  await page.waitForFunction(() => !document.getElementById('playable').disabled, null, { timeout: 50000 })
  await checkGL()
  const file = await save('playable')
  await file.saveAs(playerPath)
  const html = await readFile(playerPath, 'utf8')
  assert.ok(!html.includes('private-source-74') && !html.includes(png.subarray(0, 120).toString('base64')))
  assert.ok(html.length < 3000000, 'the standalone player should omit the models')
  await page.goto(pathToFileURL(playerPath).href)
  await checkName('Photograph')
  assert.equal(await element('create').isVisible(), false)
  const { form } = unpack(await element('seed').textContent(), [])
  let near = -Infinity,
    far = Infinity
  for (let i = 2; i < form.point.length; i += 4) {
    near = Math.max(near, form.point[i])
    far = Math.min(far, form.point[i])
  }
  assert.ok(near - far > 1, 'local depth inference should produce a non-flat relief')
  await page.mouse.move(420, 314)
  await page.mouse.wheel(0, -310)
  await element('reset').waitFor()
  await click('reset')
  await element('reset').waitFor({ state: 'hidden' })
  await checkGL()
  console.log('✓ Model inference, export, independent playback and interaction')

  // Browser-generated moving test pattern. Watch the actual track, so a
  // hidden video element alone cannot pass a camera shutdown check.
  await page.goto(new URL('../Shoal.html', import.meta.url).href)
  await page.evaluate(() => {
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (options) => {
      if (options.audio !== false) throw Error('Unexpected audio capture request')
      window.stream = await open(options)
      return window.stream
    }
  })
  await click('create')
  await click('mirror')
  await page.waitForFunction(() => !!window.stream?.active && !document.getElementById('done').disabled)
  await click('cancel')
  assert.equal(await page.evaluate(() => window.stream.active), false)
  await checkGL()
  console.log('✓ Synthetic camera stream opens and closes on cancel')

  // Exercise real DOM event propagation without reading or replacing the system clipboard.
  await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.getContext('2d').fillRect(30, 40, 100, 100)
    const pixels = await new Promise((resolve) => c.toBlob(resolve))
    const clipboardData = new DataTransfer()
    clipboardData.items.add(new File([pixels], 'pasted.png', { type: 'image/png' }))
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true }))
  })
  await page.waitForFunction(() => document.getElementById('name').textContent === 'Photograph')
  await page.waitForFunction(() => !document.getElementById('playable').disabled, null, { timeout: 50000 })
  await checkGL()
  console.log('✓ Pasted image enters the same offline workflow')
} finally {
  await browser.close()
  await unlink(playerPath).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  await rmdir(directory)
}
