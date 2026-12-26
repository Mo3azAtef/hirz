import { HeartPulse } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { WellbeingDashboard, type WellbeingChallenge, type WellbeingLog } from '@/components/wellbeing/wellbeing-dashboard'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'الرفاه الرقمي' }

export default async function WellbeingPage() {
  const user = await getCurrentUser()
  let logs: WellbeingLog[] = []
  let challenges: WellbeingChallenge[] = []

  if (user) {
    const supabase = await createClient()
    const since = new Date()
    since.setDate(since.getDate() - 30)
    const sinceIso = since.toISOString().slice(0, 10)

    const [logsResult, challengesResult] = await Promise.all([
      supabase
        .from('wellbeing_logs')
        .select('id, kind, minutes, occurred_on, label, created_at')
        .gte('occurred_on', sinceIso)
        .order('occurred_on', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(300),
      supabase
        .from('wellbeing_challenges')
        .select('id, slug, completed_on')
        .gte('completed_on', sinceIso)
        .order('completed_on', { ascending: false })
        .limit(200),
    ])
    logs = (logsResult.data as WellbeingLog[] | null) ?? []
    challenges = (challengesResult.data as WellbeingChallenge[] | null) ?? []
  }

  return (
    <div>
      <PageHeader
        icon={HeartPulse}
        eyebrow="Digital Wellbeing"
        title="مركز الرفاه الرقمي"
        description="علاقة متوازنة مع التكنولوجيا تبدأ بملاحظة عاداتك. سجّل وقت استخدامك، استخدم مؤقت التركيز، وأنجز تحديات يومية بسيطة، مع تحليلات تساعدك على فهم نمطك دون أحكام."
      />
      <WellbeingDashboard signedIn={Boolean(user)} initialLogs={logs} initialChallenges={challenges} />
    </div>
  )
}
