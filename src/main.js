import { View } from './view.js'
import { Ocean } from './ocean.js'
import { humpback } from './whale.js'
import { manta, nettle, koi } from './animals.js'
import { photoCanvas, imprint, sculpt, lettering } from './imprint.js'
import { Vision } from './depth.js'
import { Mirror } from './mirror.js'
import { Sketch } from './sketch.js'
import { Acoustics } from './acoustics.js'
import { unpack, interactiveFile } from './keepsake.js'
import {
  $,
  download,
  insideMenu,
  openMenu,
  initControls,
  setButton,
  status,
  announce,
  menu,
  saveFrame,
  reduce,
  hint
} from './controls.js'

function main() {
  const canvas = $('water')
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!gl) throw Error('No WebGL 2')
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  const software = /swiftshader|llvmpipe|software rasterizer|basic render driver/i.test(renderer)
  const pixelBudget = software ? 260000 : 4200000
  const size = () => {
    const ratio = Math.min(devicePixelRatio, Math.sqrt(pixelBudget / Math.max(1, innerWidth * innerHeight)))
    canvas.width = Math.max(1, Math.round(innerWidth * ratio))
    canvas.height = Math.max(1, Math.round(innerHeight * ratio))
  }
  size()
  // IDs are stable in saved files. The browsing order can be changed independently.
  const makers = [humpback, manta, nettle, koi]
  const order = [0, 2, 1, 3]
  const seed = $('seed').textContent
  const limit = software ? 8192 : 65536
  const player = seed ? unpack(seed, makers, limit) : null
  const count = player ? player.form.point.length / 4 : limit
  const gallery = [player ? player.form : humpback(count)]
  let ocean = new Ocean(gl, gallery[0], software)
  let lost = false
  const view = new View()
  view.reset(gallery[0].kind)
  view.formWidth = gallery[0].width ?? 10
  ;[view.yaw, view.pitch] = view.angles
  const sound = new Acoustics()
  const depth = new Vision('depth')
  const mirror = new Mirror()
  const sketch = new Sketch($('sketch'), $('undo'), $('redo'), (canvas) =>
    preview(imprint(count, canvas, 'draw'))
  )
  let current = 0,
    mode = '',
    draft = null
  let time = player?.time ?? 0,
    last = 0,
    paused = false,
    capture = false,
    invalid = true
  let request = 0,
    pending = null
  let arrival = !player && !reduce.matches
  let discovered = false
  const explored = () => hint()
  const clean = () => {
    menu()
    $('stage').classList.toggle('clean')
  }

  initControls(!!player)
  announce(gallery[0], count)
  if (player?.form.kind === 5) view.revealStart = time

  function pause(stop) {
    paused = stop
    if (paused) view.clear()
    setButton('play', paused ? 'Resume' : 'Pause', paused ? 'play' : 'pause')
    invalid = true
  }
  pause(reduce.matches)
  reduce.addEventListener('change', (e) => {
    if (e.matches) pause(true)
  })

  function show(form, transition = true) {
    arrival = false
    if (transition) view.reset(form.kind)
    view.formWidth = form.width ?? 10
    if (lost) return
    ocean.form(form, transition)
    if (paused || reduce.matches) {
      ocean.start = true
      ocean.age = 10
    }
    invalid = true
  }

  function syncSave() {
    const busy = pending === gallery[current]
    $('playable').disabled = busy
    $('playable').querySelector('span').textContent = busy ? 'Adding depth…' : 'Save interactive file'
  }

  function select(index) {
    ++request
    menu()
    const total = Math.max(gallery.length, order.length)
    current = (index + total) % total
    gallery[current] ??= makers[order[current]](count)
    const form = gallery[current]
    announce(form, count)
    syncSave()
    show(form)
    if (pending === form) status('Adding depth on this device…', 0)
    else status()
    sound.bubbles()
  }
  function browse(by) {
    select(current + by)
    if (!discovered) {
      hint('browse')
      discovered = true
    }
  }
  $('next').onclick = () => browse(1)
  $('prev').onclick = () => browse(-1)
  $('reset').onclick = () => {
    view.reset()
    invalid = true
  }
  $('play').onclick = () => pause(!paused)
  $('sound').onclick = async () => {
    try {
      const on = await sound.toggle()
      setButton('sound', on ? 'Mute sound' : 'Enable sound', on ? 'sound' : 'mute')
    } catch {
      status('Sound is unavailable in this browser.')
    }
  }
  $('photo').onclick = () => {
    capture = true
    menu()
  }
  $('playable').onclick = () => {
    const form = gallery[current]
    if (pending === form) return
    try {
      const file = interactiveFile($('player').textContent, form, count, time)
      download(file, 'Shoal - ' + form.name + '.html')
    } catch {
      status('Couldn’t save the interactive file. Try again.')
    }
    menu()
  }
  $('help').onclick = () => {
    view.clear()
    menu()
    $('guide').showModal()
  }

  function endEdit() {
    if (mode === 'draw') sketch.end()
    if (mode === 'mirror') {
      mirror.stop()
      ocean.clearMirror()
    }
    mode = ''
    syncKeyboard()
    draft = null
    view.fixed = false
    $('instruction').hidden = true
    $('editor').hidden = true
    $('shelf').hidden = false
    $('play').hidden = $('help').hidden = false
    $('entry').value = ''
    status()
  }
  function cancel() {
    endEdit()
    select(current)
  }
  function preview(form) {
    $('done').disabled = !form
    if (form) show(form, !draft)
    draft = form
    invalid = true
  }
  function begin(next) {
    ++request
    if (mode) endEdit()
    explored()
    $('stage').classList.remove('clean')
    menu()
    status()
    mode = next
    view.reset(4)
    view.fixed = next === 'draw'
    $('shelf').hidden = true
    $('editor').hidden = false
    $('play').hidden = $('help').hidden = true
    $('entry').hidden = mode !== 'text'
    $('sketch').hidden = $('history').hidden = mode !== 'draw'
    $('record').hidden = mode !== 'mirror'
    $('doneLabel').textContent = mode === 'mirror' ? 'Freeze' : 'Done'
    $('done').disabled = true
    if (mode === 'text') {
      $('entry').focus({ preventScroll: true })
      syncKeyboard()
    }
    if (mode === 'draw') {
      sketch.begin()
      view.formWidth = sketch.canvas.width / 100
    }
    invalid = true
  }

  // One custom shelf position, kept only in this window. It stays accessible
  // after browsing the other formations until a new work is finished.
  function keep(form) {
    const wasVisible = !!draft
    ++request
    depth.cancel()
    pending = null
    endEdit()
    current = order.length
    gallery[current] = form
    announce(form, count)
    syncSave()
    show(form, !wasVisible)
    sound.bubbles()
  }
  async function develop(source, artwork = source) {
    const form = imprint(count, artwork)
    if (!form) throw Error('This image is transparent. Choose an image with visible pixels.')
    keep(form)
    discovered = true
    pending = form
    syncSave()
    status('Adding depth on this device…', 0)
    try {
      const field = await depth.estimate(source)
      if (!field || pending !== form) return
      sculpt(form, field)
      if (gallery[current] === form && !mode) {
        show(form, false)
        if (!view.dirty) {
          if (!paused && !reduce.matches) view.revealStart = time
          hint('photo')
        }
        status()
      }
    } catch {
      if (pending === form && gallery[current] === form && !mode)
        status('Depth estimation failed. Your image is still interactive in 2D.', 5400)
    } finally {
      if (pending === form) {
        pending = null
        syncSave()
      }
    }
  }
  async function openImage(file) {
    if (!file || lost) return
    const id = ++request
    explored()
    menu()
    try {
      const source = await photoCanvas(file)
      if (request === id) await develop(source)
    } catch (e) {
      if (request === id) status(e.message)
    }
  }

  $('draw').onclick = () => begin('draw')
  $('text').onclick = () => begin('text')
  $('image').onclick = () => {
    menu()
    $('file').click()
  }
  $('file').onchange = () => {
    const file = $('file').files[0]
    $('file').value = ''
    openImage(file)
  }
  $('cancel').onclick = cancel
  $('done').onclick = () => {
    if (!draft) return
    if (mode === 'mirror') {
      const { source, cutout } = mirror.freeze()
      develop(source, cutout).catch((e) => {
        cancel()
        status(e.message)
      })
    } else keep(mode === 'draw' ? imprint(count, sketch.finish(), 'draw') : draft)
  }
  $('entry').oninput = () => preview(imprint(count, lettering($('entry').value), 'text'))
  $('mirror').onclick = async () => {
    begin('mirror')
    const id = ++request
    $('record').textContent = 'Starting camera…'
    try {
      const first = await mirror.start()
      if (!first || id !== request || mode !== 'mirror') return
      pause(false)
      preview(imprint(count, first, 'mirror'))
      $('record').textContent = 'Live · On this device'
      mirror.video.srcObject.getVideoTracks()[0].onended = () => {
        if (mode === 'mirror') {
          cancel()
          status('Camera disconnected. Choose Live mirror to reconnect.')
        }
      }
    } catch (e) {
      if (id !== request || mode !== 'mirror') return
      cancel()
      status(
        e.name === 'NotAllowedError'
          ? 'Allow camera access in your browser to use Live mirror.'
          : 'No camera is available. Open an image instead.',
        5000
      )
    }
  }

  window.ondragover = (e) => {
    e.preventDefault()
    if (!player && !mode && !$('guide').open && e.dataTransfer.types.includes('Files'))
      $('drop').hidden = false
  }
  window.ondragleave = (e) => {
    if (!e.relatedTarget) $('drop').hidden = true
  }
  window.ondrop = (e) => {
    e.preventDefault()
    $('drop').hidden = true
    if (!player && !mode && !$('guide').open) openImage(e.dataTransfer.files[0])
  }
  window.addEventListener('paste', (e) => {
    const image = Array.from(e.clipboardData?.files ?? []).find((file) => file.type.startsWith('image/'))
    if (image && !player && !mode && !$('guide').open) {
      e.preventDefault()
      openImage(image)
    }
  })

  let tap = null
  view.bind(canvas, (action, event) => {
    if (mode === 'draw') return false
    if (openMenu()) {
      menu()
      return false
    }
    explored()
    if (action === 'press') {
      if (event.pointerType === 'touch' && !view.pointers.size && !mode) {
        const now = performance.now()
        if (tap && now - tap.time < 310 && Math.hypot(tap.x - event.clientX, tap.y - event.clientY) < 35) {
          clean()
          tap = null
        } else tap = { time: now, x: event.clientX, y: event.clientY }
      }
      if (paused) pause(false)
      sound.bubbles(view.cursor[0])
    }
    invalid = true
    return true
  })
  canvas.ondblclick = (e) => {
    if (!mode && e.pointerType !== 'touch' && !e.sourceCapabilities?.firesTouchEvents) $('reset').click()
  }
  document.onpointerdown = (e) => {
    if (e.target !== canvas && !insideMenu(e.target)) menu()
  }
  window.onkeydown = (e) => {
    if (lost || $('guide').open) return
    const key = e.key.toLowerCase()
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (mode === 'draw' && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) sketch.redo()
        else sketch.undo()
      }
      return
    }
    if (key === 'escape') {
      if (mode) cancel()
      else if (openMenu()) {
        const trigger = openMenu()
        menu()
        trigger.focus()
      } else if ($('stage').classList.contains('clean')) clean()
      else $('reset').click()
      return
    }
    if (mode) {
      if (key === 'enter' && e.target === $('entry') && !e.isComposing) $('done').click()
      return
    }
    if (
      e.target instanceof HTMLButtonElement &&
      (key === ' ' || key === 'enter') &&
      e.target.matches(':focus-visible')
    )
      return
    if (key.startsWith('arrow') && e.shiftKey) {
      e.preventDefault()
      explored()
      view.turn(
        { arrowleft: -0.18, arrowright: 0.18 }[key] || 0,
        { arrowup: -0.14, arrowdown: 0.14 }[key] || 0
      )
      invalid = true
      return
    }
    if (['+', '=', '-', '_'].includes(key)) {
      e.preventDefault()
      view.cursor = [0, 0]
      view.dive(key === '+' || key === '=' ? 1.25 : 0.8)
      invalid = true
      explored()
      return
    }
    if (key === ' ') {
      e.preventDefault()
      if (!e.repeat) {
        pause(false)
        explored()
        view.cursor = [0, 0]
        view.press()
        sound.bubbles()
      }
      return
    }
    const button = {
      arrowleft: 'prev',
      arrowright: 'next',
      m: 'sound',
      s: 'photo',
      p: 'play',
      f: 'full',
      '?': 'help',
      d: 'draw',
      t: 'text',
      i: 'image',
      0: 'reset'
    }[key]
    if (player && ['prev', 'next', 'draw', 'text', 'image'].includes(button)) return
    if (button || key === 'h') {
      e.preventDefault()
      if (e.repeat) return
      if (key === 'h') clean()
      else $(button).click()
    }
  }
  window.onkeyup = (e) => {
    if (e.key === ' ') view.lift()
  }

  // Some mobile browsers shrink the page for the on-screen keyboard.
  // Others shrink only the visual viewport. Keep the field in view in both.
  function syncKeyboard() {
    const vp = window.visualViewport
    const gap = mode === 'text' && vp ? Math.max(0, innerHeight - vp.height - vp.offsetTop) : 0
    $('editor').style.setProperty('--keyboard', gap + 'px')
    $('editor').classList.toggle('compact', innerHeight - gap < 355)
    if (mode === 'text') {
      const top = document.querySelector('header').getBoundingClientRect().bottom
      const bottom = document.querySelector('.editbar').getBoundingClientRect().top - 10
      view.fitText(top, bottom, innerHeight)
    } else view.textSpace = null
    invalid = true
  }
  window.visualViewport?.addEventListener('resize', syncKeyboard)
  window.visualViewport?.addEventListener('scroll', syncKeyboard)
  window.onresize = () => {
    syncKeyboard()
    size()
    if (!lost) ocean.resize()
    if (mode === 'draw') sketch.resize()
    invalid = true
  }
  document.onvisibilitychange = () => {
    if (document.hidden && mode === 'mirror') cancel()
    view.clear()
    last = 0
  }
  window.addEventListener('pagehide', () => {
    if (mode === 'mirror') cancel()
  })

  // The browser may reclaim every WebGL resource on sleep or under memory
  // pressure. Reconstruct from the current local formation, including a draft.
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    lost = true
    capture = false
    if (mode === 'mirror') cancel()
    view.clear()
    menu()
    $('stage').inert = true
    $('error').hidden = false
    $('error').textContent = 'Waiting for graphics to recover. If this continues, reload the file.'
  })
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      size()
      ocean = new Ocean(gl, draft ?? gallery[current], software)
      lost = false
      invalid = true
      last = 0
      $('stage').inert = false
      $('error').hidden = true
      if (mode === 'text') $('entry').focus({ preventScroll: true })
    } catch {
      $('error').textContent = 'Graphics could not recover. Reload the file to restart.'
    }
  })

  function frame(ms) {
    if (lost) {
      requestAnimationFrame(frame)
      return
    }
    const dt = last ? Math.min((ms - last) * 0.001, 0.075) : 1 / 60
    last = ms
    if (!paused) time += dt
    if (!paused || invalid || capture) {
      view.still = paused || reduce.matches
      const scene = view.update(time, dt, canvas.width, canvas.height, innerHeight)
      scene.showFish = !mode || !!draft
      scene.uArrival = arrival ? time : 10
      if (paused) scene.uStep = 0
      mirror.update(ocean, status)
      ocean.draw(scene)
      $('reset').hidden = !view.dirty || !!mode
      invalid = false
      if (capture) {
        capture = false
        saveFrame(canvas, gallery[current].name)
      }
    }
    sound.update(view, paused)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

try {
  main()
} catch (err) {
  const output = $('error')
  $('shelf').hidden = true
  document.querySelector('.tools').hidden = true
  output.hidden = false
  output.textContent =
    'Shoal needs WebGL 2. Turn on graphics acceleration and reopen it in a recent browser.'
  console.error(err)
}
