import { splitMentions, EVERYONE } from '../lib/mentions'

/**
 * Message text with @mentions of group members drawn as pills.
 * A mention of the reader (or @everyone) gets the stronger highlight.
 */
function MentionText({ text, names, me, onDark = false }) {
  const parts = splitMentions(text, names)
  if (parts.length === 1 && !parts[0].mention) return text
  const mine = (m) => m === EVERYONE || (me && m.toLowerCase() === me.trim().toLowerCase())
  return parts.map((p, i) => {
    if (!p.mention) return <span key={i}>{p.text}</span>
    const tone = onDark
      ? 'bg-white/20 text-inherit'
      : mine(p.mention) ? 'bg-lamp text-owl' : 'bg-action-soft text-action'
    return <span key={i} className={`rounded px-1 font-semibold ${tone}`}>{p.text}</span>
  })
}

export default MentionText
