// Dev-only sample data for the home feed (VITE_FEED_MOCK=1). Never bundled otherwise.
// Behaves like the real API: cursor pagination, reactions, comments, deletes, all in memory.

const pad = (n) => String(n).padStart(2, '0')
// Zone-less local wall time, like the backend sends.
function stamp(minutesAgo) {
  const d = new Date(Date.now() - minutesAgo * 60_000)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
function ahead(days, hour, minute = 0) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(hour, minute, 0, 0)
  return stamp((Date.now() - d.getTime()) / 60_000)
}
const wait = (ms = 350) => new Promise(r => setTimeout(r, ms + Math.random() * 250))
const fail = (status, message) => Object.assign(new Error(message), { response: { status, data: { message } } })

const people = {
  jamie:  { id: 11, name: 'Jamie Chen',       major: 'Computer Science', year: 'Junior',    profilePicURL: null },
  maria:  { id: 12, name: 'Maria Alvarez',    major: 'Biology',          year: 'Sophomore', profilePicURL: null },
  devon:  { id: 13, name: 'Devon Brooks',     major: 'Mathematics',      year: 'Senior',    profilePicURL: null },
  priya:  { id: 14, name: 'Priya Patel',      major: 'Nursing',          year: 'Freshman',  profilePicURL: null },
  tyler:  { id: 15, name: "Tyler O'Connor",   major: 'Criminal Justice', year: 'Junior',    profilePicURL: null },
  sam:    { id: 16, name: 'Sam Whitaker',     major: 'Psychology',       year: 'Senior',    profilePicURL: null },
  aisha:  { id: 17, name: 'Aisha Rahman',     major: 'Computer Science', year: 'Sophomore', profilePicURL: null },
  kevin:  { id: 18, name: 'Kevin Nguyen',     major: 'Business',         year: 'Junior',    profilePicURL: null },
}

const groups = [
  { id: 101, name: 'Calc II Study Group',      course: { courseCode: 'MATH 0106' } },
  { id: 102, name: 'CAIS 307 Haskell Crew',    course: { courseCode: 'CAIS 307' } },
  { id: 103, name: 'Bio 1 Lab Partners',       course: { courseCode: 'BIOL 0101' } },
]

let nextId = 1000
const me = () => ({ id: 1, name: 'You', major: '', year: '', profilePicURL: null })

function comment(postId, author, content, minutesAgo, mine = false) {
  return { id: nextId++, postId, author, content, createdAt: stamp(minutesAgo), mine }
}

const seed = [
  { a: 'jamie', m: 6, content: 'Anyone else stuck on the monad transformer part of the CAIS 307 homework? I get StateT on its own but stacking it over Maybe is melting my brain.\n\nHappy to trade notes on the type class stuff from Tuesday.', g: 102,
    r: { LIKE: 3, HELPFUL: 2 }, my: null,
    c: [['aisha', 'Same. lift finally clicked for me once I wrote the types out by hand on paper.', 4], ['devon', 'The Real World Haskell chapter on this is great: http://book.realworldhaskell.org/read/monad-transformers.html', 2]] },
  { a: 'maria', m: 42, content: 'Reminder that the Bio 1 lab practical is Friday! I made flashcards for every organelle + the cell cycle stages, link here 👉 https://quizlet.com/westfield-bio1-cells\n\nWe meet in Wilson Hall 104 Thursday at 6 if anyone wants to quiz each other.', g: null,
    r: { LIKE: 14, HELPFUL: 9, SUPPORT: 2 }, my: 'HELPFUL',
    c: [['priya', 'You are a lifesaver, thank you!!', 30], ['tyler', 'Is the practical open note or no?', 25], ['maria', 'No notes unfortunately 😭', 20]] },
  { a: 'devon', m: 130, content: 'Calc II tip that saved me: for integration by parts, pick u with LIATE (Log, Inverse trig, Algebraic, Trig, Exponential). Works like 90% of the time.', g: 101,
    r: { LIKE: 8, HELPFUL: 11, CELEBRATE: 1 }, my: 'LIKE',
    c: [['kevin', 'Wish I knew this before the last quiz', 100]] },
  { a: 'priya', m: 300, content: 'Is the library open late during finals week? Looking for a quiet spot that is not my dorm.', g: null,
    r: { LIKE: 2 }, my: null,
    c: [['sam', 'Ely Library has extended hours through the 18th. The 3rd floor quiet area is the move.', 280]] },
  { a: 'tyler', m: 60 * 20, content: 'Just passed my Statistics midterm after failing the first one. Shoutout to everyone in the Tuesday night session for not giving up on me 🎉', g: null,
    r: { CELEBRATE: 22, LIKE: 10, SUPPORT: 6 }, my: 'CELEBRATE', c: [] },
  { a: 'sam', m: 60 * 27, content: 'Looking for 2-3 people for the PSYC 101 research methods group project. I already have a topic (sleep and exam performance, very on brand right now).', g: null,
    r: { FUNNY: 4, LIKE: 3 }, my: null,
    c: [['aisha', 'I am in! DMing you', 60 * 26]] },
  { a: 'aisha', m: 60 * 50, content: 'Quick one: does anyone know if CS 210 allows Python for the final project or is it Java only?', g: null,
    r: {}, my: null, c: [] },
  { a: 'kevin', m: 60 * 72, content: 'Sharing my accounting study guide for chapters 1-6. It covers journal entries, adjusting entries, and the full accounting cycle with worked examples. I put way too much time into this so please use it lol.\n\nAlso if anyone spots mistakes let me know and I will fix them before the exam. Chapter 4 especially, I was half asleep writing that section and I am pretty sure one of the depreciation examples has the wrong numbers. The straight-line examples should be right though. I also added a one-page cheat sheet at the end with every formula we covered so far, which is the part I would actually print if I were you. Good luck everyone, we got this.', g: null,
    r: { HELPFUL: 17, LIKE: 5, SUPPORT: 1 }, my: null,
    c: [['maria', 'Not even in accounting but this is so well organized', 60 * 70]] },
  { a: 'jamie', m: 60 * 96, content: 'Haskell crew: meeting moved to the Parenzo lounge this week, the usual room is booked.', g: 102,
    r: { LIKE: 4 }, my: null, c: [] },
  { a: 'maria', m: 60 * 24 * 6, content: 'Who else is doing the Biology club bake sale on the Green? Need volunteers for the 11-1 shift.', g: null,
    r: { LIKE: 6, SUPPORT: 3 }, my: null, c: [] },
  { a: 'devon', m: 60 * 24 * 9, content: 'Series convergence tests ranked by how often I actually use them:\n1. Ratio test\n2. Comparison test\n3. Integral test\n4. Praying', g: 101,
    r: { FUNNY: 19, LIKE: 7 }, my: 'FUNNY',
    c: [['tyler', 'number 4 is undefeated', 60 * 24 * 9 - 30], ['priya', '😂😂', 60 * 24 * 9 - 20]] },
  { a: 'priya', m: 60 * 24 * 12, content: 'First semester at Westfield almost done! Thanks to everyone who answered my many many questions on here.', g: null,
    r: { SUPPORT: 12, CELEBRATE: 8 }, my: null, c: [] },
  { a: 'sam', m: 60 * 24 * 20, content: 'Free textbooks in the Scanlon lobby, mostly intro psych and sociology. First come first served.', g: null,
    r: { LIKE: 9, HELPFUL: 4 }, my: null, c: [] },
]

const groupById = Object.fromEntries(groups.map(g => [g.id, g]))
let posts = seed.map((s, i) => {
  const id = 500 - i
  const comments = (s.c ?? []).map(([who, text, m]) => comment(id, people[who], text, m))
  return {
    id, author: people[s.a], content: s.content,
    groupId: s.g, groupName: s.g ? groupById[s.g].name : null,
    createdAt: stamp(s.m),
    reactionCounts: s.r, myReaction: s.my,
    mine: false,
    _comments: comments,
  }
})
// One of "your" posts so delete is previewable.
posts.splice(3, 0, {
  id: 600, author: me(), content: 'Does anyone have the review sheet from Monday’s Calc II lecture? I had to leave early.',
  groupId: 101, groupName: groups[0].name, createdAt: stamp(200),
  reactionCounts: { LIKE: 1 }, myReaction: null, mine: true,
  _comments: [comment(600, people.devon, 'Just posted it in the group chat!', 190)],
})
// Ids descend with recency, like a real auto-increment table.
posts.forEach((p, i) => {
  p.id = 600 - i
  p._comments.forEach(c => { c.postId = p.id })
})

function view(p) {
  const { _comments, ...rest } = p
  const totalReactions = Object.values(p.reactionCounts).reduce((a, b) => a + b, 0)
  return { ...rest, totalReactions, commentCount: _comments.length, recentComments: _comments.slice(-2) }
}
const find = (id) => {
  const p = posts.find(x => x.id === id)
  if (!p) throw fail(404, 'Post not found')
  return p
}

export async function getFeed({ before, limit = 20 }) {
  await wait()
  const sorted = [...posts].sort((a, b) => b.id - a.id)
  const start = before != null ? sorted.findIndex(p => p.id < before) : 0
  const page = start < 0 ? [] : sorted.slice(start, start + limit)
  const more = start >= 0 && start + limit < sorted.length
  return { posts: page.map(view), nextBefore: more ? page[page.length - 1].id : null }
}

export async function createPost({ content, groupId }, author) {
  await wait(500)
  const g = groupId != null ? groupById[groupId] : null
  const p = {
    id: Math.max(...posts.map(x => x.id)) + 1,
    author: { ...me(), ...author }, content: content.trim(),
    groupId: g?.id ?? null, groupName: g?.name ?? null, createdAt: stamp(0),
    reactionCounts: {}, myReaction: null, mine: true, _comments: [],
  }
  posts.unshift(p)
  return view(p)
}

export async function deletePost(id) {
  await wait()
  find(id)
  posts = posts.filter(p => p.id !== id)
}

function bump(p, type, delta) {
  const counts = { ...p.reactionCounts }
  counts[type] = (counts[type] ?? 0) + delta
  if (counts[type] <= 0) delete counts[type]
  p.reactionCounts = counts
}

export async function setReaction(postId, type) {
  await wait(200)
  const p = find(postId)
  if (p.myReaction) bump(p, p.myReaction, -1)
  bump(p, type, 1)
  p.myReaction = type
  return view(p)
}

export async function clearReaction(postId) {
  await wait(200)
  const p = find(postId)
  if (p.myReaction) bump(p, p.myReaction, -1)
  p.myReaction = null
  return view(p)
}

export async function getComments(postId) {
  await wait()
  return [...find(postId)._comments]
}

export async function addComment(postId, content, author) {
  await wait(300)
  const p = find(postId)
  const c = comment(postId, { ...me(), ...author }, content.trim(), 0, true)
  p._comments.push(c)
  return c
}

export async function deleteComment(id) {
  await wait(200)
  for (const p of posts) p._comments = p._comments.filter(c => c.id !== id)
}

export async function getMyGroups() {
  await wait(150)
  return groups
}

export async function getUpcomingSessions() {
  await wait(250)
  return [
    { id: 71, scheduledAt: ahead(0, 18, 0),  durationMinutes: 90, location: 'Ely Library, Room 204', studyGroup: groups[0] },
    { id: 72, scheduledAt: ahead(1, 15, 30), durationMinutes: 60, location: 'Parenzo Hall lounge',   studyGroup: groups[1] },
    { id: 73, scheduledAt: ahead(3, 11, 0),  durationMinutes: 120, location: 'Wilson Hall 104',      studyGroup: groups[2] },
    { id: 74, scheduledAt: ahead(5, 19, 0),  durationMinutes: 60, location: 'Zoom',                  studyGroup: groups[0] },
  ]
}
