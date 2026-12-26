import { createClient } from '@/lib/supabase/client'
import type { ScanReport } from '@/lib/types'

export interface StoredSummary {
  reasons: string[]
  recommendations: string[]
  sources: Array<{ source: string; label: string; status: string; verdict?: string; detail?: string }>
  meta: Record<string, unknown>
  createdAt: string
}

/**
 * Persists a scan to the signed-in user's history. Guest scans stay ephemeral
 * unless the visitor chooses to sign in. RLS restricts inserts to the owner.
 */
export async function saveScan(report: ScanReport): Promise<'saved' | 'guest' | 'error'> {
  try {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return 'guest'

    const summary: StoredSummary = {
      reasons: report.reasons,
      recommendations: report.recommendations,
      sources: report.sources.map((source) => ({
        source: source.source,
        label: source.label,
        status: source.status,
        verdict: source.verdict,
        detail: source.detail,
      })),
      meta: report.meta ?? {},
      createdAt: report.createdAt,
    }

    const { error } = await supabase.from('scan_history').insert({
      user_id: user.id,
      type: report.type,
      target: report.target.slice(0, 500),
      target_detail: report.targetDetail?.slice(0, 300) ?? null,
      verdict: report.verdict,
      severity: report.severity,
      source: report.source.slice(0, 80),
      summary,
    })

    return error ? 'error' : 'saved'
  } catch {
    return 'error'
  }
}
