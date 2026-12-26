import { createClient } from '@supabase/supabase-js'

/**
 * Service-role client. Only import this from server route handlers or server
 * actions that have already validated the caller. Never expose it to the client.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) return null
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
