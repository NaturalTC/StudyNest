import { ExternalLink } from 'lucide-react'

// External Westfield State link with a hover arrow. `iconClassName` styles the icon slot.
export default function CampusLink({ link, className = '', iconClassName = 'h-4 w-4 flex-shrink-0 text-muted', children }) {
  const Icon = link.icon
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={`group ${className}`}>
      {children ?? <Icon className={iconClassName} aria-hidden="true" />}
      <span className="min-w-0 flex-1 truncate">{link.label}</span>
      <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}
