import { useCallback, useEffect, useRef, useState } from 'react'
import { NotebookPen, RefreshCw, WifiOff } from 'lucide-react'
import { EmptyState, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getFeed, createPost, deletePost, errorMessage } from '../lib/feedApi'
import Composer from '../components/feed/Composer'
import SessionsStrip from '../components/feed/SessionsStrip'
import PostCard from '../components/feed/PostCard'
import PostSkeleton from '../components/feed/PostSkeleton'
import AppShell from '../components/AppShell'
import SocialLayout from '../components/SocialLayout'
import ShortcutsRail from '../components/ShortcutsRail'
import ContactsRail from '../components/ContactsRail'

const PAGE_SIZE = 10

/**
 * Home news feed ("/home"): center-column content only. The page shell and side rails
 * come from the layout that wraps it.
 */
export default function Feed() {
  const { profile } = useAuth()
  const { addToast } = useToast()
  const [posts, setPosts] = useState([])
  const [nextBefore, setNextBefore] = useState(null)
  const [status, setStatus] = useState('loading')     // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState(false)
  const composerRef = useRef(null)
  const sentinelRef = useRef(null)
  const tempId = useRef(0)

  const loadFirst = useCallback(async () => {
    setStatus('loading')
    try {
      const data = await getFeed({ limit: PAGE_SIZE })
      setPosts(data.posts ?? [])
      setNextBefore(data.nextBefore ?? null)
      setMoreError(false)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    let alive = true
    getFeed({ limit: PAGE_SIZE })
      .then(data => {
        if (!alive) return
        setPosts(data.posts ?? [])
        setNextBefore(data.nextBefore ?? null)
        setStatus('ready')
      })
      .catch(() => { if (alive) setStatus('error') })
    return () => { alive = false }
  }, [])

  const loadMore = useCallback(async () => {
    if (nextBefore == null || loadingMore) return
    setLoadingMore(true)
    setMoreError(false)
    try {
      const data = await getFeed({ before: nextBefore, limit: PAGE_SIZE })
      setPosts(prev => {
        const seen = new Set(prev.map(p => p.id))
        return [...prev, ...(data.posts ?? []).filter(p => !seen.has(p.id))]
      })
      setNextBefore(data.nextBefore ?? null)
    } catch {
      setMoreError(true)
    } finally {
      setLoadingMore(false)
    }
  }, [nextBefore, loadingMore])

  // Infinite scroll: load the next page as the sentinel nears the viewport.
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || status !== 'ready' || nextBefore == null || moreError) return
    const io = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMore() },
      { rootMargin: '800px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [status, nextBefore, moreError, loadMore])

  const updatePost = useCallback((id, updater) => {
    setPosts(prev => prev.map(p => (p.id === id ? updater(p) : p)))
  }, [])

  const handleCreate = async ({ content, groupId, groupName }) => {
    const id = `tmp-${++tempId.current}`
    const author = profile && {
      id: profile.id, name: profile.name, major: profile.major, year: profile.year, profilePicURL: profile.profilePicURL,
    }
    const optimistic = {
      id, pending: true, author: author ?? { name: 'You' }, content, groupId, groupName,
      createdAt: new Date().toISOString(), reactionCounts: {}, totalReactions: 0, myReaction: null,
      commentCount: 0, recentComments: [], mine: true,
    }
    setPosts(prev => [optimistic, ...prev])
    setStatus('ready')
    try {
      const saved = await createPost({ content, groupId }, author)
      setPosts(prev => prev.map(p => (p.id === id ? saved : p)))
      return true
    } catch (err) {
      setPosts(prev => prev.filter(p => p.id !== id))
      addToast({ title: "Couldn't share your post", description: errorMessage(err), type: 'error' })
      return false
    }
  }

  const handleDelete = async (post) => {
    const index = posts.findIndex(p => p.id === post.id)
    setPosts(prev => prev.filter(p => p.id !== post.id))
    try {
      await deletePost(post.id)
      addToast({ title: 'Post deleted', type: 'success', duration: 2500 })
    } catch (err) {
      setPosts(prev => {
        if (prev.some(p => p.id === post.id)) return prev
        const next = [...prev]
        next.splice(index < 0 ? 0 : Math.min(index, next.length), 0, post)
        return next
      })
      addToast({ title: "Couldn't delete post", description: errorMessage(err), type: 'error' })
    }
  }

  return (
    <AppShell wide>
      <SocialLayout left={<ShortcutsRail />} right={<ContactsRail />}>
          <div className="mx-auto w-full max-w-[680px] space-y-4">
            <SessionsStrip />
            <Composer ref={composerRef} onSubmit={handleCreate} />

            {status === 'loading' && (
              <div className="space-y-4" aria-busy="true" aria-label="Loading posts">
                <PostSkeleton /><PostSkeleton /><PostSkeleton />
              </div>
            )}

            {status === 'error' && (
              <div className="rounded-xl border border-line/70 bg-surface shadow-lift" role="alert">
                <EmptyState icon={WifiOff} title="Couldn't load your feed"
                  body="Something went wrong reaching StudyNest. Check your connection and try again."
                  action={<button type="button" className="btn-primary" onClick={loadFirst}><RefreshCw className="h-4 w-4" /> Try again</button>} />
              </div>
            )}

            {status === 'ready' && posts.length === 0 && (
              <div className="rounded-xl border border-line/70 bg-surface shadow-lift">
                <EmptyState icon={NotebookPen} title="Your feed is quiet."
                  body="Post a question or share notes with your classmates."
                  action={<button type="button" className="btn-primary" onClick={() => composerRef.current?.focus()}>Write a post</button>} />
              </div>
            )}

            {status === 'ready' && posts.length > 0 && (
              <div className="space-y-4" aria-label="Posts" role="feed" aria-busy={loadingMore}>
                {posts.map(p => (
                  <PostCard key={p.id} post={p}
                    onChange={(updater) => updatePost(p.id, updater)}
                    onDelete={() => handleDelete(p)} />
                ))}
              </div>
            )}

            {status === 'ready' && posts.length > 0 && (
              <div ref={sentinelRef} className="flex min-h-[56px] items-center justify-center pb-6">
                {loadingMore && <Spinner />}
                {moreError && (
                  <button type="button" onClick={loadMore} className="btn-secondary btn-sm">
                    <RefreshCw className="h-3.5 w-3.5" /> Couldn't load more. Retry
                  </button>
                )}
                {!loadingMore && !moreError && nextBefore == null && (
                  <p className="text-xs font-semibold text-muted">You're all caught up</p>
                )}
              </div>
            )}
          </div>
      </SocialLayout>
    </AppShell>
  )
}
