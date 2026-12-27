import { Gamepad2 } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { DataGuardianGame, type GameScoreRow } from '@/components/games/data-guardian-game'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'لعبة حارس البيانات',
  description:
    'لعبة أمن سيبراني ممتعة للأطفال: حرّك الدرع والتقط عناصر الأمان وتجنّب الفيروسات والمحتالين، واجمع النقاط واحفظ أعلى درجة لك.',
}

export default async function GamesPage() {
  const user = await getCurrentUser()

  let bestScore = 0
  let bestCombo = 0
  let hasBest = false
  let recentScores: GameScoreRow[] = []
  let totalPlays = 0

  if (user) {
    const supabase = await createClient()
    const [bestResult, recentResult, countResult] = await Promise.all([
      supabase
        .from('game_scores')
        .select('score, best_combo')
        .eq('user_id', user.id)
        .eq('game', 'data-guardian')
        .order('score', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(1),
      supabase
        .from('game_scores')
        .select('id, score, best_combo, duration_seconds, created_at')
        .eq('user_id', user.id)
        .eq('game', 'data-guardian')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('game_scores')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('game', 'data-guardian'),
    ])

    const best = (bestResult.data as { score: number; best_combo: number }[] | null)?.[0]
    if (best) {
      bestScore = best.score
      bestCombo = best.best_combo
      hasBest = true
    }
    recentScores = (recentResult.data as GameScoreRow[] | null) ?? []
    totalPlays = countResult.count ?? 0
  }

  return (
    <div>
      <PageHeader
        icon={Gamepad2}
        eyebrow="Cyber Games for Kids"
        title="لعبة حارس البيانات"
        description="لعبة حركية ممتعة للأطفال في عالم الأمن السيبراني: حرّك الدرع والتقط عناصر الأمان المتساقطة، وتجنّب الفيروسات وروابط التصيد والمحتالين. اجمع النقاط، حافظ على سلسلة الالتقاطات، واحفظ أعلى درجة لك."
      />
      <SectionSubnav section="play" />
      <DataGuardianGame
        signedIn={Boolean(user)}
        bestScore={bestScore}
        bestCombo={bestCombo}
        hasBest={hasBest}
        recentScores={recentScores}
        totalPlays={totalPlays}
      />
    </div>
  )
}
