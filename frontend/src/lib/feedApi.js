// Home feed API calls. Shapes follow the feed contract (Post, Comment, ReactionType).
// Set VITE_FEED_MOCK=1 to preview the feed against in-memory sample data instead of the backend;
// the mock module is only bundled when that flag is on.
import api from '../api/axios'

const USE_MOCK = import.meta.env.VITE_FEED_MOCK === '1'
const mock = USE_MOCK ? () => import('./feedMock.js') : null

export async function getFeed({ before, limit = 20 } = {}) {
  if (mock) return (await mock()).getFeed({ before, limit })
  const params = { limit }
  if (before != null) params.before = before
  const res = await api.get('/feed', { params })
  return res.data
}

export async function createPost({ content, groupId }, author) {
  if (mock) return (await mock()).createPost({ content, groupId }, author)
  const res = await api.post('/posts', { content, ...(groupId != null && { groupId }) })
  return res.data
}

export async function deletePost(id) {
  if (mock) return (await mock()).deletePost(id)
  await api.delete(`/posts/${id}`)
}

export async function setReaction(postId, type) {
  if (mock) return (await mock()).setReaction(postId, type)
  const res = await api.put(`/posts/${postId}/reaction`, { type })
  return res.data
}

export async function clearReaction(postId) {
  if (mock) return (await mock()).clearReaction(postId)
  const res = await api.delete(`/posts/${postId}/reaction`)
  return res.data
}

export async function getComments(postId) {
  if (mock) return (await mock()).getComments(postId)
  const res = await api.get(`/posts/${postId}/comments`)
  return res.data
}

export async function addComment(postId, content, author) {
  if (mock) return (await mock()).addComment(postId, content, author)
  const res = await api.post(`/posts/${postId}/comments`, { content })
  return res.data
}

export async function deleteComment(id) {
  if (mock) return (await mock()).deleteComment(id)
  await api.delete(`/comments/${id}`)
}

export async function getMyGroups() {
  if (mock) return (await mock()).getMyGroups()
  const res = await api.get('/groups/my')
  return res.data
}

export async function getUpcomingSessions() {
  if (mock) return (await mock()).getUpcomingSessions()
  const res = await api.get('/meetings/upcoming')
  return res.data
}

export const errorMessage = (err, fallback = 'Check your connection and try again.') =>
  err?.response?.data?.message || fallback
