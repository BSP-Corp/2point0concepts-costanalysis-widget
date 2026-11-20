// Same calendar as the Project widget (Project_Widget 2.0 Concepts, src/lib/datePicker.ts), ported to plain JS.
/**
 * The widget's own calendar for every <input type="date">: a click anywhere in the field opens it (the browser's picker
 * is blocked inside Creator's cross-origin frame and cannot be styled). Picking a day sets the field exactly as typing
 * would (input + change events), so React forms and the inline date cells save as before. Min / max are respected;
 * typing a date still works. One listener for the whole widget.
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const pad = (n) => String(n).padStart(2, '0')
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const todayIso = () => {
  const t = new Date()
  return iso(t.getFullYear(), t.getMonth(), t.getDate())
}

/** Sets the field's value as the user would: React sees the change, native "change" listeners fire. */
function setValue(el, value) {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
  if (desc && desc.set) desc.set.call(el, value)
  else el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

export function installDatePickerOpen(doc = document) {
  let pop = null
  let target = null
  let view = { y: 0, m: 0 }

  const onFocusOut = () => setTimeout(() => target && doc.activeElement !== target && close(), 0)
  const close = () => {
    if (pop) pop.remove()
    pop = null
    if (target) target.removeEventListener('focusout', onFocusOut)
    target = null
  }

  const place = () => {
    if (!pop || !target) return
    const r = target.getBoundingClientRect()
    const w = pop.offsetWidth || 304
    const h = pop.offsetHeight || 320
    const vw = doc.documentElement.clientWidth || window.innerWidth
    const vh = doc.documentElement.clientHeight || window.innerHeight
    const below = r.bottom + 6 + h <= vh || r.top - 6 - h < 0
    pop.style.top = `${Math.max(4, below ? r.bottom + 6 : r.top - 6 - h)}px`
    pop.style.left = `${Math.max(4, Math.min(r.left, vw - w - 4))}px`
  }

  const render = () => {
    if (!pop || !target) return
    const el = target
    const value = el.value
    const min = el.min || ''
    const max = el.max || ''
    const today = todayIso()
    const lead = (new Date(Date.UTC(view.y, view.m, 1)).getUTCDay() + 6) % 7
    const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate()
    const cells = []
    for (let i = 0; i < lead; i++) cells.push('<span class="gc-cal__pad"></span>')
    for (let d = 1; d <= days; d++) {
      const v = iso(view.y, view.m, d)
      const off = (min && v < min) || (max && v > max)
      const cls = ['gc-cal__day', v === value ? 'is-on' : '', v === today ? 'is-today' : ''].filter(Boolean).join(' ')
      cells.push(
        `<button type="button" tabindex="-1" class="${cls}" data-day="${v}" aria-label="${d} ${MONTHS[view.m]} ${view.y}"${v === value ? ' aria-pressed="true"' : ''}${off ? ' disabled' : ''}>${d}</button>`,
      )
    }
    const years = []
    for (let y = view.y - 10; y <= view.y + 10; y++) years.push(`<option value="${y}"${y === view.y ? ' selected' : ''}>${y}</option>`)
    const todayOff = (min && today < min) || (max && today > max)
    pop.innerHTML = `
      <div class="gc-cal__head">
        <button type="button" tabindex="-1" class="gc-cal__nav" data-step="-1" aria-label="Previous month">‹</button>
        <select class="gc-cal__month" aria-label="Month">${MONTHS.map((n, i) => `<option value="${i}"${i === view.m ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <select class="gc-cal__year" aria-label="Year">${years.join('')}</select>
        <button type="button" tabindex="-1" class="gc-cal__nav" data-step="1" aria-label="Next month">›</button>
      </div>
      <div class="gc-cal__grid">${DAYS.map((d) => `<span class="gc-cal__dow">${d}</span>`).join('')}${cells.join('')}</div>
      <div class="gc-cal__foot">
        ${el.required ? '<span></span>' : '<button type="button" tabindex="-1" class="gc-cal__link" data-clear="1">Clear</button>'}
        <button type="button" tabindex="-1" class="gc-cal__link" data-day="${today}"${todayOff ? ' disabled' : ''}>Today</button>
      </div>`
    place()
  }

  const open = (el) => {
    if (target === el && pop) return
    close()
    target = el
    const base = el.value || (el.min && todayIso() < el.min ? el.min : todayIso())
    view = { y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 }
    pop = doc.createElement('div')
    pop.className = 'gc-cal'
    pop.setAttribute('role', 'dialog')
    pop.setAttribute('aria-label', `Choose date${el.getAttribute('aria-label') ? `: ${el.getAttribute('aria-label')}` : ''}`)
    // keep the focus in the field (inline date cells close when it leaves); the month / year lists need theirs
    pop.addEventListener('mousedown', (e) => {
      if (!(e.target instanceof HTMLSelectElement)) e.preventDefault()
    })
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('button')
      if (!b || !target || b.disabled) return
      if (b.dataset.step) {
        const d = new Date(Date.UTC(view.y, view.m + Number(b.dataset.step), 1))
        view = { y: d.getUTCFullYear(), m: d.getUTCMonth() }
        return render()
      }
      const field = target
      const next = b.dataset.clear ? '' : b.dataset.day
      if (next === undefined) return
      close()
      field.focus()
      setValue(field, next)
    })
    pop.addEventListener('change', (e) => {
      const s = e.target
      if (s.classList.contains('gc-cal__month')) view = { ...view, m: Number(s.value) }
      if (s.classList.contains('gc-cal__year')) view = { ...view, y: Number(s.value) }
      render()
    })
    doc.body.append(pop)
    el.addEventListener('focusout', onFocusOut)
    render()
  }

  const onClick = (e) => {
    const el = e.target
    if (el instanceof HTMLInputElement && el.type === 'date' && !el.disabled && !el.readOnly) {
      e.preventDefault()
      open(el)
    } else if (pop && !(pop.contains(el))) close()
  }
  const onKey = (e) => {
    if (e.key === 'Escape' && pop) {
      e.stopPropagation() // closes the calendar only, not the form or dialog behind it
      close()
    } else if (pop && target && e.target === target) setTimeout(render, 0)
  }
  const onMove = () => (pop && target && !target.isConnected ? close() : place())

  doc.addEventListener('click', onClick, true)
  doc.addEventListener('keydown', onKey, true)
  window.addEventListener('resize', onMove)
  doc.addEventListener('scroll', onMove, true)
  return () => {
    close()
    doc.removeEventListener('click', onClick, true)
    doc.removeEventListener('keydown', onKey, true)
    window.removeEventListener('resize', onMove)
    doc.removeEventListener('scroll', onMove, true)
  }
}
