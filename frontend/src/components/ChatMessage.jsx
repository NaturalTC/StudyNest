import ReactMarkdown from 'react-markdown'
import { Sparkles } from 'lucide-react'
import { Avatar } from './ui'
import MentionText from './MentionText'
import { mentionsName } from '../lib/mentions'
import FileCard from './FileCard'

const MD = {
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  ul:     ({ children }) => <ul className="mb-2 mt-1 list-disc space-y-0.5 pl-4">{children}</ul>,
  ol:     ({ children }) => <ol className="mb-2 mt-1 list-decimal space-y-1 pl-4">{children}</ol>,
  li:     ({ children }) => <li className="leading-snug">{children}</li>,
  p:      ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  h1:     ({ children }) => <h1 className="mb-1 text-base font-bold text-ink">{children}</h1>,
  h2:     ({ children }) => <h2 className="mb-1 text-sm font-bold text-ink">{children}</h2>,
  h3:     ({ children }) => <h3 className="mb-1 text-sm font-semibold text-ink">{children}</h3>,
  code:   ({ children }) => <code className="rounded bg-sunken px-1 py-0.5 font-mono text-xs">{children}</code>,
  hr:     () => <hr className="my-2 border-line" />,
}

/**
 * One chat line. `grouped` = same sender as the message above, so the
 * avatar and name are dropped and the spacing tightens.
 */
// A shared photo; tap to open full size in a new tab
function Photo({ src, own, onLoad }) {
  return (
    <a href={src} target="_blank" rel="noopener noreferrer"
      className={`block overflow-hidden rounded-xl border border-line bg-sunken ${own ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}>
      <img src={src} alt="Shared photo" onLoad={onLoad} className="max-h-80 w-auto max-w-full object-contain" />
      <span className="sr-only"> (opens full size in a new tab)</span>
    </a>
  )
}

function ChatMessage({ message, isOwn, avatarSrc, grouped = false, onMediaLoad, memberNames, myName }) {
  const isSystem = message.sender === 'system'
  const isAI     = message.sender === 'AI Assistant'

  if (isSystem) {
    return (
      <div className="my-4 flex items-center gap-3 text-2xs font-semibold text-muted">
        <span className="h-px flex-1 bg-line" />
        {message.text}
        <span className="h-px flex-1 bg-line" />
      </div>
    )
  }

  if (isAI) {
    return (
      <div className={`flex gap-3 ${grouped ? 'mt-1' : 'mt-5'}`}>
        <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-lamp-soft text-lamp ${grouped ? 'invisible' : ''}`}>
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0 max-w-[85%]">
          {!grouped && (
            <p className="mb-1 flex items-baseline gap-2">
              <span className="text-xs font-bold text-ink">Study assistant</span>
              <span className="text-2xs text-muted">{message.timestamp}</span>
            </p>
          )}
          <div className="rounded-xl rounded-tl-sm border border-lamp/30 bg-lamp-soft/50 px-3.5 py-2.5 text-sm leading-relaxed text-ink">
            <ReactMarkdown components={MD}>{message.text}</ReactMarkdown>
          </div>
        </div>
      </div>
    )
  }

  if (isOwn) {
    return (
      <div className={`flex flex-col items-end ${grouped ? 'mt-1' : 'mt-5'}`}>
        {!grouped && <span className="mb-1 text-2xs text-muted">{message.timestamp}</span>}
        {message.imageUrl && <div className="mb-1 max-w-[80%]"><Photo src={message.imageUrl} own onLoad={onMediaLoad} /></div>}
        {message.fileUrl && (
          <div className="mb-1 flex max-w-[80%] justify-end">
            <FileCard url={message.fileUrl} name={message.fileName} size={message.fileSize} type={message.fileType} own />
          </div>
        )}
        {message.text && (
          <div className="max-w-[80%] whitespace-pre-wrap break-words rounded-xl rounded-tr-sm bg-action px-3.5 py-2 text-sm leading-relaxed text-white dark:text-owl">
            <MentionText text={message.text} names={memberNames} onDark />
          </div>
        )}
      </div>
    )
  }

  const mentioned = mentionsName(message.text, myName, memberNames)

  return (
    <div className={`flex gap-3 ${grouped ? 'mt-1' : 'mt-5'}`}>
      <div className="w-8 flex-shrink-0">
        {!grouped && <Avatar name={message.sender} src={avatarSrc} size="sm" />}
      </div>
      <div className="min-w-0 max-w-[80%]">
        {!grouped && (
          <p className="mb-1 flex items-baseline gap-2">
            <span className="text-xs font-bold text-ink">{message.sender}</span>
            <span className="text-2xs text-muted">{message.timestamp}</span>
          </p>
        )}
        {message.imageUrl && <div className="mb-1"><Photo src={message.imageUrl} onLoad={onMediaLoad} /></div>}
        {message.fileUrl && (
          <div className="mb-1">
            <FileCard url={message.fileUrl} name={message.fileName} size={message.fileSize} type={message.fileType} />
          </div>
        )}
        {message.text && (
          <div className={`w-fit whitespace-pre-wrap break-words rounded-xl rounded-tl-sm border px-3.5 py-2 text-sm leading-relaxed text-ink ${mentioned ? 'border-lamp/60 bg-lamp-soft/60' : 'border-line bg-surface'}`}>
            <MentionText text={message.text} names={memberNames} me={myName} />
          </div>
        )}
      </div>
    </div>
  )
}

export default ChatMessage
