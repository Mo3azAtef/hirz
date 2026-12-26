import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'

export async function getCurrentUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
}

export async function getCurrentProfile(): Promise<{ user: Awaited<ReturnType<typeof getCurrentUser>>; profile: Profile | null }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { user: null, profile: null }

  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, role, status, created_at')
    .eq('id', user.id)
    .maybeSingle()

  return { user, profile: (data as Profile | null) ?? null }
}

export async function requireUser(nextPath = '/workspace') {
  const { user, profile } = await getCurrentProfile()
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(nextPath)}`)
  return { user, profile }
}

export async function requireAdmin() {
  const { user, profile } = await requireUser('/admin')
  if (!profile || profile.role !== 'admin' || profile.status !== 'active') {
    redirect('/workspace?denied=admin')
  }
  return { user, profile }
}
