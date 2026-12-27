import { icon } from './icons.js'
export const $ = (id) => document.getElementById(id)
const touch = matchMedia('(pointer:coarse)').matches
export const reduce = matchMedia('(prefers-reduced-motion:reduce)')

export function setButton(id, label, glyph) {
  const el = $(id)
  el.setAttribute('aria-label', label)
  el.innerHTML = icon(glyph)
}
export function menu(open = '') {
  for (const id of ['save', 'create']) {
    const trigger = $(id)
    $(trigger.getAttribute('aria-controls')).hidden = open !== id
    trigger.setAttribute('aria-expanded', String(open === id))
  }
}
export const openMenu = () => $('shelf').querySelector('button[aria-expanded="true"]')
export const insideMenu = (el) => el.closest?.('.menu, .actions')
export function announce(form, count) {
  $('name').textContent = form.name
  $('count').textContent = count.toLocaleString('en-US') + ' fish'
  $('water').setAttribute('aria-label', form.name + ' formed by ' + $('count').textContent)
}

let hintTimer
export function hint(action) {
  clearTimeout(hintTimer)
  $('stage').classList.toggle('explored', !action)
  if (!action) return
  $('hintText').textContent = touch
    ? 'Drag with two fingers to orbit'
    : action === 'photo'
      ? 'Right-drag to orbit'
      : 'Drop a photo · Right-drag to orbit'
  hintTimer = setTimeout(() => hint(), 7000)
}

let statusTimer
export function status(text = '', duration = 3500) {
  clearTimeout(statusTimer)
  $('status').hidden = !text
  $('status').textContent = text
  if (text && duration) statusTimer = setTimeout(() => status(), duration)
}

export function initControls(player) {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon)
  })
  if (touch) {
    $('hint').querySelector('i').innerHTML = icon('hand')
    $('hintText').textContent = 'Hold to swirl · Pinch to dive'
  }
  const actions = touch
    ? [
        ['Scatter', 'Tap'],
        ['Swirl', 'Hold and drag'],
        ['Dive', 'Pinch'],
        ['Orbit', 'Drag with two fingers'],
        ['Hide controls', 'Two quick taps']
      ]
    : [
        ['Scatter', 'Click'],
        ['Swirl', 'Hold and drag or hold Space'],
        ['Dive', 'Scroll or + / −'],
        ['Orbit', 'Right-drag or Shift + arrows'],
        ['Reset view', '0'],
        ['Change formation', '← / →'],
        ['Save frame', 'S'],
        ['Pause', 'P'],
        ['Sound', 'M'],
        ['Hide controls', 'H']
      ]
  if (player) {
    document.body.classList.add('player')
    $('prev').hidden = $('next').hidden = $('create').hidden = true
    $('guide').querySelector('p').hidden = true
    setButton('save', 'Save frame', 'capture')
  }
  for (const [name, keys] of actions) {
    if (player && name === 'Change formation') continue
    const dt = document.createElement('dt'),
      dd = document.createElement('dd')
    dt.textContent = name
    dd.textContent = keys
    $('gestures').append(dt, dd)
  }
  $('close').onclick = () => $('guide').close()
  $('guide').onclick = (e) => {
    if (e.target !== $('guide')) return
    const r = e.target.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      e.target.close()
  }
  for (const id of ['save', 'create']) {
    const trigger = $(id)
    trigger.onclick = () => {
      if (player) return $('photo').click()
      const list = $(trigger.getAttribute('aria-controls'))
      const open = list.hidden
      menu(open ? id : '')
      if (open && trigger.matches(':focus-visible')) list.querySelector('button').focus()
    }
  }
  document.addEventListener('focusin', (e) => {
    if (!insideMenu(e.target)) menu()
    if (e.target.matches('button:focus-visible')) $('stage').classList.remove('clean')
  })
  $('full').hidden = !document.fullscreenEnabled
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      status('Full screen is unavailable in this window.')
    }
  }
  document.onfullscreenchange = () => {
    if (document.fullscreenElement) setButton('full', 'Exit full screen', 'exit')
    else setButton('full', 'Full screen', 'full')
  }
}

export function download(blob, filename) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 8000)
}

export function saveFrame(canvas, name) {
  const finish = () => {
    $('photo').disabled = false
  }
  $('photo').disabled = true
  try {
    canvas.toBlob((blob) => {
      finish()
      if (!blob) return status('This frame couldn’t be saved. Try again.')
      download(blob, 'Shoal - ' + name + '.png')
    }, 'image/png')
  } catch {
    finish()
    status('This frame couldn’t be saved. Try again.')
  }
}
