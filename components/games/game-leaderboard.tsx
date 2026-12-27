'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Crown, Medal, RefreshCw, Trophy, Users } from 'lucide-react'

export interface LeaderboardRow {
  rank: number
  player_name: string
  score: number
  best_combo: number
  achieved_at: string
  is_me: boolean
  total_players: number
}

interface Props {
  rows: LeaderboardRow[]
  signedIn: boolean
  limit: number
  unavailable?: boolean
}

const PODIUM_STYLES = [
  {
    avatar: 'size-14 border-verdict-medium/60 bg-verdict-medium/15 text-verdict-medium sm:size-16',
    label: 'text-verdict-medium',
    pedestal:
      'h-20 border-verdict-medium/50 bg-gradient-to-t from-verdict-medium/35 to-verdict-medium/5 text-verdict-medium shadow-[0_0_46px_-14px_rgba(255,208,77,0.65)] sm:h-24',
  },
  {
    avatar: 'size-12 border-verdict-low/45 bg-verdict-low/10 text-verdict-low sm:size-14',
    label: 'text-verdict-low',
    pedestal: 'h-14 border-verdict-low/35 bg-gradient-to-t from-verdict-low/25 to-verdict-low/5 text-verdict-low sm:h-16',
  },
  {
    avatar: 'size-12 border-verdict-high/45 bg-verdict-high/10 text-verdict-high sm:size-14',
    label: 'text-verdict-high',
    pedestal: 'h-10 border-verdict-high/35 bg-gradient-to-t from-verdict-high/25 to-verdict-high/5 text-verdict-high sm:h-12',
  },
]

function initialOf(name: string) {
  return Array.from(name.trim())[0] ?? '؟'
}

function formatShortDate(value: string) {
  return new Date(value).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

function MeBadge() {
  return (
    <span className="shrink-0 rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary">
      أنت
    </span>
  )
}

function ListRow({ row }: { row: LeaderboardRow }) {
  return (
    <li
      value={row.rank}
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
        row.is_me ? 'border-primary/45 bg-primary/[0.08]' : 'border-border/70 bg-surface-1/40'
      }`}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60 text-sm font-extrabold tabular-nums">
        {row.rank}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <span className="truncate">{row.player_name}</span>
          {row.is_me && <MeBadge />}
        </p>
        <p className="text-[11px] text-muted-foreground">
          أطول سلسلة {row.best_combo} · {formatShortDate(row.achieved_at)}
        </p>
      </div>
      <p className="shrink-0 text-base font-extrabold tabular-nums">
        {row.score}
        <span className="ms-1 text-[10px] font-medium text-muted-foreground">نقطة</span>
      </p>
    </li>
  )
}

export function GameLeaderboard({ rows, signedIn, limit, unavailable = false }: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function refresh() {
    startTransition(() => router.refresh())
  }

  const top = rows.slice(0, 3)
  const rest = rows.slice(3, limit)
  const outside = rows.slice(limit)
  const totalPlayers = rows[0]?.total_players ?? 0

  // RTL podium order: second place on the right, champion in the centre, third on the left.
  const podiumSlots = [1, 0, 2].filter((place) => top[place])

  return (
    <section className="card-surface overflow-hidden" aria-labelledby="leaderboard-heading">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-verdict-medium/35 bg-verdict-medium/10 text-verdict-medium">
            <Trophy className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="leaderboard-heading" className="text-base font-extrabold sm:text-lg">
              لوحة الصدارة العامة
            </h2>
            <p className="text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
              أفضل نتيجة لكل لاعب في لعبة حارس البيانات
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {totalPlayers > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-1/60 px-3 py-1.5 text-xs text-muted-foreground">
              <Users className="size-3.5 text-primary" aria-hidden="true" />
              اللاعبون: <span className="font-bold text-foreground tabular-nums">{totalPlayers}</span>
            </span>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={pending}
            aria-label="تحديث لوحة الصدارة"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-1/60 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-60"
          >
            <RefreshCw className={`size-3.5 ${pending ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">{pending ? 'جارٍ التحديث…' : 'تحديث'}</span>
          </button>
        </div>
      </header>

      {unavailable ? (
        <div className="flex flex-col items-center px-4 py-10 text-center">
          <p className="text-sm font-bold">تعذّر تحميل لوحة الصدارة حاليًا</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            النتائج المحفوظة بأمان، حاول التحديث بعد قليل.
          </p>
          <button
            type="button"
            onClick={refresh}
            disabled={pending}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-primary/40 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-60"
          >
            <RefreshCw className={`size-3.5 ${pending ? 'animate-spin' : ''}`} aria-hidden="true" /> إعادة المحاولة
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center px-4 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl border border-border bg-surface-1/60 text-muted-foreground">
            <Medal className="size-7" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-bold">لا توجد نتائج على اللوحة بعد</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            {signedIn
              ? 'العب أول جولة واحفظ نتيجتك لتكون أول اسم يتصدّر لوحة الصدارة.'
              : 'سجّل الدخول والعب جولة واحدة ليظهر اسمك ونتيجتك على لوحة الصدارة.'}
          </p>
          {!signedIn && (
            <Link
              href="/auth/login?next=/games"
              className="brand-gradient mt-4 inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs font-extrabold text-[#04121f]"
            >
              تسجيل الدخول
            </Link>
          )}
        </div>
      ) : (
        <>
          {top.length > 0 && (
            <div className="bg-gradient-to-b from-verdict-medium/[0.06] to-transparent px-3 pt-8 pb-3 sm:px-6 sm:pt-10">
              <ol className="mx-auto flex max-w-2xl items-end justify-center gap-2 sm:gap-5" aria-label="أفضل ثلاثة لاعبين">
                {podiumSlots.map((place) => {
                  const row = top[place]
                  const style = PODIUM_STYLES[place]
                  return (
                    <li key={`podium-${place}`} className="flex min-w-0 max-w-[190px] flex-1 flex-col items-center">
                      <div className="relative">
                        {place === 0 && (
                          <Crown
                            className="absolute -top-4 left-1/2 size-5 -translate-x-1/2 -rotate-6 text-verdict-medium"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`flex items-center justify-center rounded-full border-2 font-extrabold shadow-lg ${style.avatar}`}
                          aria-hidden="true"
                        >
                          {initialOf(row.player_name)}
                        </span>
                      </div>
                      <p className="mt-2 flex max-w-full items-center gap-1 text-xs font-bold sm:text-sm">
                        <span className="truncate">{row.player_name}</span>
                        {row.is_me && <MeBadge />}
                      </p>
                      <p className="text-[11px] text-muted-foreground">أطول سلسلة {row.best_combo}</p>
                      <p className="mt-0.5 text-lg font-extrabold tabular-nums sm:text-2xl">
                        {row.score}
                        <span className="ms-1 text-[10px] font-medium text-muted-foreground">نقطة</span>
                      </p>
                      <div
                        className={`mt-2 flex w-full items-start justify-center rounded-t-xl border border-b-0 pt-2 text-xl font-extrabold tabular-nums sm:text-2xl ${style.pedestal}`}
                      >
                        <span className="sr-only">المركز</span>
                        {row.rank}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}

          {(rest.length > 0 || outside.length > 0) && (
            <div className="border-t border-border px-3 py-3 sm:px-6">
              {rest.length > 0 && (
                <ol className="flex flex-col gap-1.5" aria-label="بقية الترتيب">
                  {rest.map((row, index) => (
                    <ListRow key={`rest-${index}`} row={row} />
                  ))}
                </ol>
              )}

              {outside.length > 0 && (
                <div className="mt-3 rounded-2xl border border-dashed border-primary/35 bg-primary/[0.04] p-2.5">
                  <p className="px-1 pb-2 text-[11px] font-bold text-primary">مركزك الحالي</p>
                  <ol className="flex flex-col gap-1.5" aria-label="مركزك في لوحة الصدارة">
                    {outside.map((row, index) => (
                      <ListRow key={`outside-${index}`} row={row} />
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background/30 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground sm:px-6">
        <p>يُعرض هنا اسم العرض من الملف الشخصي فقط، ولا تظهر عناوين البريد الإلكتروني.</p>
        {signedIn ? (
          <Link href="/settings" className="font-semibold text-primary hover:underline">
            تغيير الاسم المعروض
          </Link>
        ) : (
          <Link href="/auth/login?next=/games" className="font-semibold text-primary hover:underline">
            سجّل الدخول للظهور على اللوحة
          </Link>
        )}
      </footer>
    </section>
  )
}
