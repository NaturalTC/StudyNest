// @mentions in group chat. Matching mirrors the backend's MentionParser:
// case-insensitive, longest name first, word boundary after the name, and an
// "@" stuck to a word (an email address) isn't a mention.
import { useCallback, useMemo, useState } from 'react'

export const EVERYONE = 'everyone'

const isWordChar = (ch) => !!ch && /[\p{L}\p{N}]/u.test(ch)

function matchesAt(text, pos, word) {
  if (text.substr(pos, word.length).toLowerCase() !== word.toLowerCase()) return false
  return !isWordChar(text.charAt(pos + word.length))
}

/**
 * Splits text into plain and mention parts:
 * [{ text }] or [{ text: '@Jamie Chen', mention: 'Jamie Chen' | 'everyone' }].
 */
export function splitMentions(text, names) {
  if (!text || !text.includes('@')) return [{ text: text ?? '' }]
  const sorted = [...new Set((names ?? []).map(n => n?.trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length)
  const parts = []
  let plainStart = 0
  let i = text.indexOf('@')
  while (i >= 0) {
    let next = i + 1
    if (!isWordChar(text.charAt(i - 1))) {
      const name = matchesAt(text, i + 1, EVERYONE) ? EVERYONE : sorted.find(n => matchesAt(text, i + 1, n))
      if (name) {
        next = i + 1 + name.length
        if (i > plainStart) parts.push({ text: text.slice(plainStart, i) })
        parts.push({ text: text.slice(i, next), mention: name })
        plainStart = next
      }
    }
    i = text.indexOf('@', next)
  }
  if (plainStart < text.length) parts.push({ text: text.slice(plainStart) })
  return parts
}

/** True if the text mentions `name` directly or via @everyone. */
export function mentionsName(text, name, names) {
  if (!name) return false
  const me = name.trim().toLowerCase()
  return splitMentions(text, names).some(p => p.mention && (p.mention === EVERYONE || p.mention.toLowerCase() === me))
}

// The "@query" being typed right before the caret, or null
export function activeMentionQuery(text, caret) {
  const before = text.slice(0, caret)
  const at = before.lastIndexOf('@')
  if (at < 0 || isWordChar(before.charAt(at - 1))) return null
  const query = before.slice(at + 1)
  if (query.length > 40 || /[\n@]/.test(query) || /^\s/.test(query)) return null
  return { start: at, query }
}

/**
 * State for the composer's mention autocomplete. Wire `onInput` to the textarea's
 * change/select/click events, give `onKeyDown` first dibs on key presses (it
 * returns true when it used the key), and render <MentionPicker {...picker} />.
 */
export function useMentionPicker({ members, me, value, setValue, inputRef }) {
  const [state, setState] = useState(null) // { start, query, caret }
  const [active, setActive] = useState(0)

  const options = useMemo(() => {
    if (!state) return []
    const q = state.query.toLowerCase()
    const people = (members ?? [])
      .filter(m => m?.name && m.name !== me)
      .filter(m => m.name.toLowerCase().split(/\s+/).some(w => w.startsWith(q)) || m.name.toLowerCase().startsWith(q))
      .map(m => ({ key: `m-${m.id ?? m.name}`, label: m.name, src: m.profilePicURL }))
    const everyone = EVERYONE.startsWith(q) ? [{ key: 'everyone', label: EVERYONE, everyone: true }] : []
    return [...everyone, ...people].slice(0, 8)
  }, [state, members, me])

  const open = options.length > 0
  const activeIndex = Math.min(active, Math.max(options.length - 1, 0))

  const onInput = useCallback((el) => {
    if (!el) return
    const found = activeMentionQuery(el.value, el.selectionStart ?? el.value.length)
    setState(found ? { ...found, caret: el.selectionStart } : null)
    setActive(0)
  }, [])

  const close = useCallback(() => setState(null), [])

  const pick = useCallback((option) => {
    if (!state || !option) return
    const insert = `@${option.label} `
    const next = value.slice(0, state.start) + insert + value.slice(state.caret)
    const caret = state.start + insert.length
    setValue(next)
    setState(null)
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(caret, caret)
    })
  }, [state, value, setValue, inputRef])

  const onKeyDown = useCallback((e) => {
    if (!open) return false
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((activeIndex + step + options.length) % options.length)
      return true
    }
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
      e.preventDefault()
      pick(options[activeIndex])
      return true
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
      return true
    }
    return false
  }, [open, options, activeIndex, pick, close])

  return {
    onInput,
    onKeyDown,
    close,
    picker: { open, options, activeIndex, onPick: pick, onHover: setActive },
  }
}
