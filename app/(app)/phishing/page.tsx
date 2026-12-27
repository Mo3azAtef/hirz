import { Fish } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { PhishingSimulator, type PhishingRunRow } from '@/components/phishing/phishing-simulator'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'محاكي رسائل التصيد الاحتيالي',
  description: 'تدرّب على اكتشاف رسائل التصيد الاحتيالي: 10 رسائل في كل جولة، اختر تصيد أم سليمة، واعرف السبب ونتيجتك.',
}

export default async function PhishingPage() {
  const user = await getCurrentUser()

  let bestScore: number | null = null
  let recentRuns: PhishingRunRow[] = []

  if (user) {
    const supabase = await createClient()
    const [bestResult, recentResult] = await Promise.all([
      supabase
        .from('phishing_sim_runs')
        .select('score')
        .eq('user_id', user.id)
        .order('score', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(1),
      supabase
        .from('phishing_sim_runs')
        .select('id, score, total, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5),
    ])
    const best = (bestResult.data as { score: number }[] | null)?.[0]
    bestScore = best ? best.score : null
    recentRuns = (recentResult.data as PhishingRunRow[] | null) ?? []
  }

  return (
    <div>
      <PageHeader
        icon={Fish}
        eyebrow="Phishing Message Simulator"
        title="محاكي رسائل التصيد الاحتيالي"
        description="تدرّب على تمييز رسائل التصيد عن الرسائل السليمة قبل أن تواجهها في الواقع: 10 رسائل في كل جولة، تخمّن فيها نوع الرسالة، ثم تعرف فورًا إن كنت محقًا والسبب، وفي النهاية تحصل على نتيجتك من 10."
      />
      <SectionSubnav section="play" />
      <PhishingSimulator signedIn={Boolean(user)} bestScore={bestScore} recentRuns={recentRuns} />
    </div>
  )
}
