import { useRef } from 'react'
import { Camera, Trash2, Check, Lock } from 'lucide-react'
import { Avatar, Spinner } from './ui'
import { subjectTone, deptOf } from '../lib/subjects'

function StudyGroupCard({ group, joined, joinLoading, picLoading, onJoin, onLeave, onDelete, onUploadPic, isCreator, onViewDetails }) {
  const memberCount = group.members?.length ?? 0
  const courseCode  = group.course?.courseCode ?? ''
  const fileInputRef = useRef(null)

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) onUploadPic(group, file)
    e.target.value = ''
  }

  return (
    <article className="panel flex flex-col overflow-hidden transition-shadow hover:shadow-pop">
      {/* Cover: group photo, or the department code on a subject tint */}
      <div className={`group/cover relative h-28 flex-shrink-0 overflow-hidden ${group.groupPicURL ? '' : subjectTone(courseCode)}`}>
        {group.groupPicURL ? (
          <img src={group.groupPicURL} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="absolute -bottom-3 left-4 select-none font-display text-[4.5rem] font-bold leading-none opacity-90">
            {deptOf(courseCode)}
          </span>
        )}

        {isCreator && (
          <>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} disabled={picLoading} />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center gap-2 bg-owl/0 text-sm font-semibold text-white opacity-0 transition group-hover/cover:bg-owl/45 group-hover/cover:opacity-100 focus-visible:bg-owl/45 focus-visible:opacity-100"
              aria-label={`Change photo for ${group.name}`}
            >
              {picLoading ? <Spinner className="h-5 w-5" /> : <><Camera className="h-4 w-4" /> Change photo</>}
            </button>
          </>
        )}

        <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
          {joined && <span className="chip bg-surface/90 text-good"><Check className="h-3 w-3" /> Joined</span>}
          {!joined && group.hasPassword && <span className="chip bg-surface/90 text-muted"><Lock className="h-3 w-3" /> Private</span>}
          {isCreator && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(group) }}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-muted transition-colors hover:bg-bad hover:text-white"
              aria-label={`Delete ${group.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-2xs font-bold text-muted">{courseCode}</p>
        <h3 className="mt-0.5 text-base font-bold leading-snug text-ink">
          <button onClick={() => onViewDetails(group)} className="text-left hover:text-action">{group.name}</button>
        </h3>
        <p className="mt-0.5 text-sm text-muted line-clamp-1">{group.course?.courseName}</p>

        <div className="mt-4 flex items-center gap-2.5">
          <div className="flex -space-x-2">
            {(group.members ?? []).slice(0, 4).map((m, i) => (
              <Avatar key={i} name={m.name} src={m.profilePicURL} size="xs" ring />
            ))}
          </div>
          <span className="text-xs text-muted">
            {memberCount} {memberCount === 1 ? 'member' : 'members'}
          </span>
        </div>

        <div className="mt-5 flex gap-2 border-t border-line pt-4">
          <button onClick={() => onViewDetails(group)} className="btn-ghost btn-sm flex-1">Details</button>
          {joined ? (
            <button onClick={() => onLeave(group)} disabled={joinLoading} className="btn-secondary btn-sm flex-1">
              {joinLoading ? 'Leaving…' : 'Leave'}
            </button>
          ) : (
            <button onClick={() => onJoin(group)} disabled={joinLoading} className="btn-primary btn-sm flex-1">
              {joinLoading ? 'Joining…' : 'Join group'}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export default StudyGroupCard
