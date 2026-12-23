// Reaction types from the feed contract, with the emoji and label shown in the UI.
export const REACTIONS = [
  { type: 'LIKE',      emoji: '👍', label: 'Like',      color: 'text-action' },
  { type: 'HELPFUL',   emoji: '💡', label: 'Helpful',   color: 'text-lamp' },
  { type: 'FUNNY',     emoji: '😂', label: 'Funny',     color: 'text-lamp' },
  { type: 'CELEBRATE', emoji: '🎉', label: 'Celebrate', color: 'text-good' },
  { type: 'SUPPORT',   emoji: '🫶', label: 'Support',   color: 'text-bad' },
]

export const REACTION_BY_TYPE = Object.fromEntries(REACTIONS.map(r => [r.type, r]))

// Local copy of the server's counting rules, for optimistic updates.
export function applyReaction(post, type) {
  const counts = { ...post.reactionCounts }
  const prev = post.myReaction
  let total = post.totalReactions ?? 0
  if (prev) {
    counts[prev] = (counts[prev] ?? 0) - 1
    if (counts[prev] <= 0) delete counts[prev]
    total -= 1
  }
  if (type) {
    counts[type] = (counts[type] ?? 0) + 1
    total += 1
  }
  return { ...post, reactionCounts: counts, totalReactions: Math.max(0, total), myReaction: type }
}

export function topReactions(counts = {}, n = 3) {
  return Object.entries(counts)
    .filter(([type, c]) => c > 0 && REACTION_BY_TYPE[type])
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([type]) => REACTION_BY_TYPE[type])
}
