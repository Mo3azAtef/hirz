import { Gamepad2 } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SectionSubnav } from '@/components/section-subnav'
import { DataGuardianGame, type GameScoreRow } from '@/components/games/data-guardian-game'
import { GameLeaderboard, type LeaderboardRow } from '@/components/games/game-leaderboard'
import { getCurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const GAME_KEY = 'data-guardian'
const LEADERBOARD_LIMIT = 10

export const metadata = {
  title: 'لعبة حارس البيانات',
  description:
    'لعبة أمن سيبراني ممتعة للأطفال: حرّك الدرع والتقط عناصر الأمان وتجنّب الفيروسات والمحتالين، واجمع النقاط واحفظ أعلى درجة لك وتنافس على لوحة الصدارة العامة.',
}

interface LeaderboardRpcRow {
  rank: number | string
  player_name: string
  score: number
  best_combo: number
  achieved_at: string
  is_me: boolean
  total_players: number | string
}

export default async function GamesPage() {
  const user = await getCurrentUser()
  const supabase = await createClient()

  const leaderboardPromise = supabase.rpc('get_game_leaderboard', {
    p_game: GAME_KEY,
    p_limit: LEADERBOARD_LIMIT,
  })

  let bestScore = 0
  let bestCombo = 0
  let hasBest = false
  let recentScores: GameScoreRow[] = []
  let totalPlays = 0

  if (user) {
    const [bestResult, recentResult, countResult] = await Promise.all([
      supabase
        .from('game_scores')
        .select('score, best_combo')
        .eq('user_id', user.id)
        .eq('game', GAME_KEY)
        .order('score', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(1),
      supabase
        .from('game_scores')
        .select('id, score, best_combo, duration_seconds, created_at')
        .eq('user_id', user.id)
        .eq('game', GAME_KEY)
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('game_scores')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('game', GAME_KEY),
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

  const { data: leaderboardData, error: leaderboardError } = await leaderboardPromise
  const leaderboard: LeaderboardRow[] = ((leaderboardData as LeaderboardRpcRow[] | null) ?? []).map((row) => ({
    rank: Number(row.rank),
    player_name: row.player_name,
    score: Number(row.score),
    best_combo: Number(row.best_combo),
    achieved_at: row.achieved_at,
    is_me: Boolean(row.is_me),
    total_players: Number(row.total_players),
  }))

  return (
    <div>
      <PageHeader
        icon={Gamepad2}
        eyebrow="Cyber Games for Kids"
        title="لعبة حارس البيانات"
        description="لعبة حركية ممتعة للأطفال في عالم الأمن السيبراني: حرّك الدرع والتقط عناصر الأمان المتساقطة، وتجنّب الفيروسات وروابط التصيد والمحتالين. اجمع النقاط، حافظ على سلسلة الالتقاطات، واحفظ أعلى درجة لك وتنافس على لوحة الصدارة العامة."
      />
      <SectionSubnav section="play" />
      <div className="flex flex-col gap-5">
        <DataGuardianGame
          signedIn={Boolean(user)}
          bestScore={bestScore}
          bestCombo={bestCombo}
          hasBest={hasBest}
          recentScores={recentScores}
          totalPlays={totalPlays}
        />
        <GameLeaderboard
          rows={leaderboard}
          signedIn={Boolean(user)}
          limit={LEADERBOARD_LIMIT}
          unavailable={Boolean(leaderboardError)}
        />
      </div>
    </div>
  )
}
