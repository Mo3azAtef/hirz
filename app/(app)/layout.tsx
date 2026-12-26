import { AppShell, type ShellNotification } from '@/components/app-shell'
import { getCurrentProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getCurrentProfile()

  let notifications: ShellNotification[] = []
  if (user) {
    const supabase = await createClient()
    const { data } = await supabase
      .from('notifications')
      .select('id, title, body, kind, href, read_at, created_at')
      .order('created_at', { ascending: false })
      .limit(12)
    notifications = (data as ShellNotification[] | null) ?? []
  }

  return (
    <AppShell
      user={user ? { id: user.id, email: user.email ?? null } : null}
      profile={
        profile
          ? { display_name: profile.display_name, role: profile.role, status: profile.status }
          : null
      }
      notifications={notifications}
    >
      {children}
    </AppShell>
  )
}
