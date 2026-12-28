/**
 * Three-column social layout for use inside <AppShell wide>.
 *
 *   <SocialLayout left={<ShortcutsRail />} right={<ContactsRail />}>{feed}</SocialLayout>
 *
 * - left rail: 280px, shown from xl up
 * - center: up to 680px, full width on small screens
 * - right rail: 320px, shown from lg up
 * Rails stick under the 3.5rem top bar and scroll on their own. Pass null to omit one.
 */
export default function SocialLayout({ left = null, right = null, children, className = '' }) {
  const rail = 'sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain scroll-thin py-4'
  return (
    <div className={`mx-auto flex w-full max-w-[1400px] justify-center gap-6 px-3 sm:px-4 lg:px-6 ${className}`}>
      {left && (
        <aside className="hidden w-[280px] flex-shrink-0 xl:block" aria-label="Sidebar">
          <div className={`${rail} -ml-2 pl-2 pr-1`}>{left}</div>
        </aside>
      )}

      <div className="w-full min-w-0 max-w-[680px] flex-1 py-4 sm:py-6">{children}</div>

      {right && (
        <aside className="hidden w-[320px] flex-shrink-0 lg:block" aria-label="Contacts and sessions">
          <div className={`${rail} -mr-2 pl-1 pr-2`}>{right}</div>
        </aside>
      )}
    </div>
  )
}
