// Renders text with URLs turned into links. Line breaks are kept by the parent's whitespace-pre-line.
const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<]+)/gi
const TRAILING = /[.,!?;:'")\]]+$/

export default function LinkifiedText({ text }) {
  const parts = []
  let last = 0
  for (const m of text.matchAll(URL_RE)) {
    let url = m[0]
    const trail = url.match(TRAILING)?.[0] ?? ''
    // Keep a closing paren when the URL itself opened one, e.g. wiki links.
    const keep = trail.startsWith(')') && url.includes('(') ? 1 : 0
    const cut = trail.length - keep
    if (cut > 0) url = url.slice(0, -cut)
    if (m.index > last) parts.push(text.slice(last, m.index))
    const href = url.startsWith('www.') ? `https://${url}` : url
    parts.push(
      <a key={m.index} href={href} target="_blank" rel="noopener noreferrer"
        className="break-all font-medium text-action hover:underline">
        {url}
      </a>
    )
    last = m.index + url.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}
