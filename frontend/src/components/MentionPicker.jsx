import { AtSign } from 'lucide-react'
import { Avatar } from './ui'

/** Autocomplete list shown above the chat composer while typing "@name". */
function MentionPicker({ open, options, activeIndex, onPick, onHover }) {
  if (!open) return null
  return (
    <ul id="mention-picker" role="listbox" aria-label="Mention someone"
      className="absolute bottom-full left-0 z-20 mb-2 w-64 max-w-[85vw] overflow-hidden panel p-1 shadow-pop animate-fade-in">
      {options.map((o, i) => (
        <li key={o.key} id={`mention-${o.key}`} role="option" aria-selected={i === activeIndex}
          onMouseDown={e => { e.preventDefault(); onPick(o) }}
          onMouseEnter={() => onHover(i)}
          className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${i === activeIndex ? 'bg-sunken text-ink' : 'text-muted'}`}>
          {o.everyone ? (
            <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-action-soft text-action">
              <AtSign className="h-3.5 w-3.5" />
            </span>
          ) : (
            <Avatar name={o.label} src={o.src} size="xs" />
          )}
          <span className="truncate font-medium text-ink">{o.everyone ? '@everyone' : o.label}</span>
          {o.everyone && <span className="ml-auto text-2xs text-muted">Notify all</span>}
        </li>
      ))}
    </ul>
  )
}

export default MentionPicker
