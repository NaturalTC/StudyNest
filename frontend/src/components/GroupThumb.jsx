import { subjectTone, deptOf } from '../lib/subjects'

// Square group image: the group's photo, or its department code on the subject tint.
export default function GroupThumb({ group, size = 'h-11 w-11' }) {
  if (group?.groupPicURL) {
    return <img src={group.groupPicURL} alt="" className={`${size} flex-shrink-0 rounded-lg object-cover`} />
  }
  return (
    <span className={`${size} flex flex-shrink-0 items-center justify-center rounded-lg font-display text-xs font-bold ${subjectTone(group?.course?.courseCode)}`}>
      {deptOf(group?.course?.courseCode).slice(0, 4) || 'G'}
    </span>
  )
}
