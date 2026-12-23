import { useEffect, useRef, useState } from 'react'
import { ThumbsUp } from 'lucide-react'
import { REACTIONS, REACTION_BY_TYPE } from './reactions'

const OPEN_DELAY = 450
const CLOSE_DELAY = 300
const LONG_PRESS = 450

/**
 * Like button with a reaction picker.
 * - Click: Like, or remove your current reaction.
 * - Hover (mouse) or long-press (touch): opens the picker.
 * - Keyboard: ArrowUp / ArrowDown opens the picker; arrows move, Enter picks, Escape closes.
 */
export default function ReactionButton({ current, onReact, disabled }) {
  const [open, setOpen] = useState(false)
  const openTimer = useRef(null)
  const closeTimer = useRef(null)
  const pressTimer = useRef(null)
  const suppressClick = useRef(false)
  const mainRef = useRef(null)
  const optionRefs = useRef([])
  const wrapRef = useRef(null)

  const mine = current ? REACTION_BY_TYPE[current] : null

  const clearTimers = () => {
    clearTimeout(openTimer.current)
    clearTimeout(closeTimer.current)
    clearTimeout(pressTimer.current)
  }
  useEffect(() => clearTimers, [])

  // Close on outside tap (touch users have no mouseleave).
  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const openPicker = (focusIndex) => {
    clearTimers()
    setOpen(true)
    if (focusIndex != null) requestAnimationFrame(() => optionRefs.current[focusIndex]?.focus())
  }
  const closePicker = (refocus = false) => {
    clearTimers()
    setOpen(false)
    if (refocus) mainRef.current?.focus()
  }

  const pick = (type) => {
    closePicker(true)
    onReact(type === current ? null : type)
  }

  const onMainClick = () => {
    if (suppressClick.current) { suppressClick.current = false; return }
    closePicker()
    onReact(current ? null : 'LIKE')
  }

  const onMainKeyDown = (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const idx = Math.max(0, REACTIONS.findIndex(r => r.type === current))
      openPicker(idx)
    }
  }

  const onOptionKeyDown = (e, i) => {
    const n = REACTIONS.length
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); optionRefs.current[(i + 1) % n]?.focus() }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); optionRefs.current[(i - 1 + n) % n]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); optionRefs.current[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); optionRefs.current[n - 1]?.focus() }
    else if (e.key === 'Escape') { e.preventDefault(); closePicker(true) }
    else if (e.key === 'Tab') closePicker()
  }

  const onPointerEnter = (e) => {
    if (e.pointerType !== 'mouse' || disabled) return
    clearTimeout(closeTimer.current)
    if (!open) openTimer.current = setTimeout(() => setOpen(true), OPEN_DELAY)
  }
  const onPointerLeave = (e) => {
    if (e.pointerType !== 'mouse') return
    clearTimeout(openTimer.current)
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY)
  }
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' || disabled) return
    pressTimer.current = setTimeout(() => {
      suppressClick.current = true
      setOpen(true)
    }, LONG_PRESS)
  }
  const cancelPress = () => clearTimeout(pressTimer.current)

  return (
    <div ref={wrapRef} className="relative flex-1" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
      {open && (
        <div role="toolbar" aria-label="Choose a reaction"
          className="absolute bottom-full left-0 z-20 mb-2 flex animate-fade-in items-center gap-0.5 rounded-full border border-line bg-surface p-1.5 shadow-pop">
          {REACTIONS.map((r, i) => (
            <button key={r.type} type="button"
              ref={el => { optionRefs.current[i] = el }}
              onClick={() => pick(r.type)}
              onKeyDown={(e) => onOptionKeyDown(e, i)}
              aria-label={r.label}
              aria-pressed={current === r.type}
              title={r.label}
              className={`group relative flex h-10 w-10 items-center justify-center rounded-full text-2xl transition-transform duration-150 hover:-translate-y-1 hover:scale-125 focus-visible:-translate-y-1 focus-visible:scale-125 ${current === r.type ? 'bg-action-soft' : ''}`}>
              <span aria-hidden="true">{r.emoji}</span>
              <span className="pointer-events-none absolute -top-7 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-2xs font-semibold text-surface opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {r.label}
              </span>
            </button>
          ))}
        </div>
      )}

      <button ref={mainRef} type="button" disabled={disabled}
        onClick={onMainClick}
        onKeyDown={onMainKeyDown}
        onPointerDown={onPointerDown}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(e) => { if (suppressClick.current || open) e.preventDefault() }}
        aria-haspopup="true"
        aria-expanded={open}
        aria-pressed={!!mine}
        aria-label={mine ? `${mine.label}, remove reaction. Press up arrow for more reactions` : 'Like. Press up arrow for more reactions'}
        className={`flex w-full select-none items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors hover:bg-sunken disabled:opacity-50 ${mine ? mine.color : 'text-muted'}`}>
        {mine
          ? <span className="text-lg leading-none" aria-hidden="true">{mine.emoji}</span>
          : <ThumbsUp className="h-[18px] w-[18px]" aria-hidden="true" />}
        {mine ? mine.label : 'Like'}
      </button>
    </div>
  )
}
