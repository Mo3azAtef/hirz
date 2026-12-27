'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bug,
  Fish,
  Flame,
  Gauge,
  Gift,
  HardDriveDownload,
  Heart,
  KeyRound,
  Link2,
  Lock,
  MessageSquareWarning,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserX,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { GuestNotice } from '@/components/ui-kit'

interface ItemDef {
  key: string
  label: string
  icon: LucideIcon
  tip: string
}

const GOOD_ITEMS: ItemDef[] = [
  { key: 'password', label: 'كلمة مرور قوية', icon: KeyRound, tip: 'كلمة مرور قوية وفريدة تحمي حسابك!' },
  { key: 'update', label: 'تحديث أمني', icon: RefreshCw, tip: 'التحديثات تسدّ الثغرات التي يستغلها المخترقون.' },
  { key: 'twofa', label: 'تحقق بخطوتين', icon: ShieldCheck, tip: 'التحقق بخطوتين يحمي حسابك حتى لو عرف أحد كلمة مرورك!' },
  { key: 'backup', label: 'نسخة احتياطية', icon: HardDriveDownload, tip: 'النسخة الاحتياطية تنقذ ملفاتك من الضياع.' },
  { key: 'lock', label: 'قفل الشاشة', icon: Lock, tip: 'اقفل شاشتك دائمًا عند ترك جهازك.' },
  { key: 'trusted', label: 'رابط موثوق', icon: BadgeCheck, tip: 'افحص النطاق قبل فتح أي رابط.' },
]

const BAD_ITEMS: ItemDef[] = [
  { key: 'phish', label: 'رابط تصيد', icon: Fish, tip: 'روابط التصيد تسرق كلمات المرور. لا تضغطها!' },
  { key: 'virus', label: 'فيروس', icon: Bug, tip: 'الملفات المجهولة قد تحمل فيروسات! لا تفتحها.' },
  { key: 'scam', label: 'محتال', icon: UserX, tip: 'المحتال يطلب رمز التحقق أو المال. لا تثق به!' },
  { key: 'spam', label: 'رسالة احتيال', icon: MessageSquareWarning, tip: 'الرسائل المستعجلة قد تكون احتيالًا. تمهّل!' },
  { key: 'prize', label: 'جائزة وهمية', icon: Gift, tip: 'لا توجد جائزة مجانية مقابل بيانات بطاقتك!' },
  { key: 'badlink', label: 'رابط مشبوه', icon: Link2, tip: 'الروابط الغريبة تفتح أبوابًا للمخترقين.' },
]

const START_HEARTS = 3
const ITEM_BOX_W = 104
const ITEM_HALF_W = 48
const ITEM_H = 64
const PLAYER_HALF_W = 44
const PLAYER_H = 68
const PLAYER_BOTTOM_OFFSET = 16
const PLAYER_SPEED = 560
const MAX_POPUPS = 10

const IDLE_SPEECH = 'حرّك الدرع والتقط عناصر الأمان!'
const DEFAULT_SPEECH = 'استمر! أنت تحمي البيانات.'

type Phase = 'idle' | 'playing' | 'paused' | 'over'
type SpeechTone = 'good' | 'bad' | 'info'
type PopupTone = 'good' | 'bad' | 'combo'

interface FallingItem {
  id: number
  kind: 'good' | 'bad'
  defIndex: number
  x: number
  cx: number
  y: number
  vy: number
  amp: number
  phase: number
  freq: number
}

interface Popup {
  id: number
  x: number
  y: number
  text: string
  tone: PopupTone
}

export interface GameScoreRow {
  id: string
  score: number
  best_combo: number
  duration_seconds: number
  created_at: string
}

interface Props {
  signedIn: boolean
  bestScore: number
  bestCombo: number
  hasBest: boolean
  recentScores: GameScoreRow[]
  totalPlays: number
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function comboMultiplier(combo: number) {
  return 1 + Math.min(4, Math.floor(combo / 3))
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function DataGuardianGame({ signedIn, bestScore, bestCombo, hasBest, recentScores, totalPlays }: Props) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('idle')
  const [score, setScore] = useState(0)
  const [hearts, setHearts] = useState(START_HEARTS)
  const [combo, setCombo] = useState(0)
  const [level, setLevel] = useState(1)
  const [best, setBest] = useState<{ score: number; combo: number } | null>(
    hasBest ? { score: bestScore, combo: bestCombo } : null,
  )
  const [final, setFinal] = useState<{ score: number; bestCombo: number; duration: number; record: boolean } | null>(null)
  const [popups, setPopups] = useState<Popup[]>([])
  const [speech, setSpeech] = useState<{ text: string; tone: SpeechTone }>({ text: IDLE_SPEECH, tone: 'info' })
  const [shake, setShake] = useState(false)
  const [flash, setFlash] = useState(false)
  const [muted, setMuted] = useState(false)
  const [fieldSize, setFieldSize] = useState({ w: 0, h: 0 })
  const [saving, setSaving] = useState(false)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const [, setFrameTick] = useState(0)

  const fieldRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const speechTimerRef = useRef<number | null>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const mutedRef = useRef(false)
  const bestRef = useRef(best)
  const draggingRef = useRef(false)

  const stateRef = useRef({
    running: false,
    paused: false,
    lastTime: 0,
    elapsed: 0,
    w: 0,
    h: 0,
    playerX: 0,
    targetX: null as number | null,
    moveLeft: false,
    moveRight: false,
    items: [] as FallingItem[],
    nextId: 1,
    nextPopupId: 1,
    lastSpawn: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hearts: START_HEARTS,
    level: 1,
  })

  useEffect(() => {
    bestRef.current = best
  }, [best])

  // Measure the playfield and keep the shield inside the new bounds.
  useEffect(() => {
    const element = fieldRef.current
    if (!element) return
    const measure = () => {
      const rect = element.getBoundingClientRect()
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      if (!w || !h) return
      const s = stateRef.current
      s.w = w
      s.h = h
      if (!s.running && s.elapsed === 0) s.playerX = w / 2
      s.playerX = clamp(s.playerX, PLAYER_HALF_W + 8, Math.max(PLAYER_HALF_W + 8, w - PLAYER_HALF_W - 8))
      setFieldSize({ w, h })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Stop the loop and release audio when leaving the page.
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current)
      const ctx = audioRef.current
      if (ctx) {
        try {
          void ctx.close()
        } catch {
          // لا شيء
        }
      }
    }
  }, [])

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) pauseGame()
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      const s = stateRef.current
      if (!s.running) return
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        s.moveLeft = true
        event.preventDefault()
      } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
        s.moveRight = true
        event.preventDefault()
      } else if (event.key === 'Escape' || event.key === ' ') {
        event.preventDefault()
        if (!event.repeat) togglePause()
      }
    }
    const handleKeyUp = (event: KeyboardEvent) => {
      const s = stateRef.current
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') s.moveLeft = false
      else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') s.moveRight = false
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
    // الدوال المستخدمة هنا تعتمد على refs فقط، لذا يكفي ربط المستمعات مرة واحدة.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function beep(freq: number, delay: number, duration: number, type: OscillatorType = 'sine', volume = 0.05) {
    if (mutedRef.current) return
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      if (!audioRef.current) audioRef.current = new Ctor()
      const ctx = audioRef.current
      if (ctx.state === 'suspended') void ctx.resume()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const start = ctx.currentTime + delay
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration + 0.02)
    } catch {
      // الصوت تحسين اختياري فقط
    }
  }

  function speak(text: string, tone: SpeechTone = 'info', hold = 1900) {
    setSpeech({ text, tone })
    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current)
    speechTimerRef.current = window.setTimeout(() => {
      setSpeech({ text: DEFAULT_SPEECH, tone: 'info' })
    }, hold)
  }

  function addPopup(x: number, y: number, text: string, tone: PopupTone) {
    const id = stateRef.current.nextPopupId
    stateRef.current.nextPopupId += 1
    setPopups((prev) => [...prev.slice(-(MAX_POPUPS - 1)), { id, x, y, text, tone }])
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((popup) => popup.id !== id))
    }, 900)
  }

  function spawnItem() {
    const s = stateRef.current
    const badOnScreen = s.items.filter((item) => item.kind === 'bad').length
    const badChance = Math.min(0.42, 0.26 + s.elapsed * 0.0016)
    const kind: 'good' | 'bad' = badOnScreen >= 3 ? 'good' : Math.random() < badChance ? 'bad' : 'good'
    const defs = kind === 'good' ? GOOD_ITEMS : BAD_ITEMS
    const margin = ITEM_BOX_W / 2 + 6
    const x = margin + Math.random() * Math.max(1, s.w - margin * 2)
    const baseSpeed = 150 + Math.min(270, s.elapsed * 4.4)
    const vy = baseSpeed * (0.9 + Math.random() * 0.25)
    s.items.push({
      id: s.nextId,
      kind,
      defIndex: Math.floor(Math.random() * defs.length),
      x,
      cx: x,
      y: -ITEM_H - 6,
      vy,
      amp: 5 + Math.random() * 12,
      phase: Math.random() * Math.PI * 2,
      freq: 1.4 + Math.random() * 1.6,
    })
    s.nextId += 1
  }

  function resetState() {
    const s = stateRef.current
    s.running = true
    s.paused = false
    s.lastTime = 0
    s.elapsed = 0
    s.items = []
    s.lastSpawn = 0
    s.score = 0
    s.combo = 0
    s.bestCombo = 0
    s.hearts = START_HEARTS
    s.level = 1
    s.moveLeft = false
    s.moveRight = false
    s.targetX = null
    s.playerX = s.w / 2
  }

  function startGame() {
    const s = stateRef.current
    if (!s.w || !s.h) return
    resetState()
    setScore(0)
    setCombo(0)
    setHearts(START_HEARTS)
    setLevel(1)
    setPopups([])
    setFinal(null)
    setSavedNote(null)
    setPhase('playing')
    speak('جاهز؟ حرّك الدرع والتقط عناصر الأمان!', 'info', 2400)
    beep(440, 0, 0.09, 'triangle')
    beep(660, 0.1, 0.12, 'triangle')
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(frame)
  }

  function pauseGame() {
    const s = stateRef.current
    if (!s.running || s.paused) return
    s.paused = true
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    setPhase('paused')
  }

  function resumeGame() {
    const s = stateRef.current
    if (!s.running || !s.paused) return
    s.paused = false
    s.lastTime = performance.now()
    setPhase('playing')
    rafRef.current = requestAnimationFrame(frame)
  }

  function togglePause() {
    if (stateRef.current.paused) resumeGame()
    else pauseGame()
  }

  function toggleMute() {
    const next = !muted
    mutedRef.current = next
    setMuted(next)
    const ctx = audioRef.current
    if (ctx) {
      if (next) void ctx.suspend().catch(() => {})
      else void ctx.resume().catch(() => {})
    }
  }

  async function saveScore(scoreValue: number, comboValue: number, duration: number) {
    setSaving(true)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setSavedNote('انتهت الجلسة. سجّل الدخول من جديد لحفظ نتيجتك.')
        return
      }
      const { error } = await supabase.from('game_scores').insert({
        user_id: user.id,
        game: 'data-guardian',
        score: clamp(Math.round(scoreValue), 0, 100000),
        best_combo: clamp(Math.round(comboValue), 0, 999),
        duration_seconds: clamp(Math.round(duration), 0, 3600),
      })
      setSavedNote(error ? 'تعذّر حفظ النتيجة، لكنها ظاهرة أمامك.' : 'تم حفظ النتيجة في سجلّك.')
      if (!error) router.refresh()
    } catch {
      setSavedNote('تعذّر حفظ النتيجة، لكنها ظاهرة أمامك.')
    } finally {
      setSaving(false)
    }
  }

  function finishGame() {
    const s = stateRef.current
    s.running = false
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null

    const finalScore = s.score
    const duration = Math.min(3600, Math.max(1, Math.round(s.elapsed)))
    const previousBest = bestRef.current?.score ?? 0
    const record = finalScore > previousBest && finalScore > 0

    setFinal({ score: finalScore, bestCombo: s.bestCombo, duration, record })
    setPhase('over')
    speak('انتهت الجولة! أنت بطل حماية البيانات.', 'info', 2600)
    beep(520, 0, 0.12, 'triangle')
    beep(392, 0.12, 0.12, 'triangle')
    beep(294, 0.24, 0.16, 'triangle')
    beep(196, 0.42, 0.28, 'triangle')

    if (record) {
      const nextBest = { score: finalScore, combo: s.bestCombo }
      bestRef.current = nextBest
      setBest(nextBest)
    }

    if (signedIn) void saveScore(finalScore, s.bestCombo, duration)
  }

  function frame(now: number) {
    const s = stateRef.current
    if (!s.running || s.paused) return

    if (s.lastTime === 0) s.lastTime = now
    const dt = Math.min(0.05, Math.max(0.001, (now - s.lastTime) / 1000))
    s.lastTime = now
    s.elapsed += dt

    const nextLevel = 1 + Math.floor(s.elapsed / 18)
    if (nextLevel !== s.level) {
      s.level = nextLevel
      setLevel(nextLevel)
      speak('مرحلة جديدة! زادت السرعة، ركّز أكثر!', 'info')
      beep(523, 0, 0.08, 'triangle')
      beep(659, 0.08, 0.08, 'triangle')
      beep(880, 0.16, 0.14, 'triangle')
    }

    // Player movement: hold buttons/keys, or follow the pointer.
    const minX = PLAYER_HALF_W + 8
    const maxX = Math.max(minX, s.w - PLAYER_HALF_W - 8)
    if (s.moveLeft) {
      s.targetX = null
      s.playerX -= PLAYER_SPEED * dt
    } else if (s.moveRight) {
      s.targetX = null
      s.playerX += PLAYER_SPEED * dt
    } else if (s.targetX !== null) {
      const diff = s.targetX - s.playerX
      if (Math.abs(diff) < 1.5) s.playerX = s.targetX
      else s.playerX += diff * Math.min(1, dt * 14)
    }
    s.playerX = clamp(s.playerX, minX, maxX)

    // Spawning speeds up over time.
    const spawnInterval = Math.max(430, 900 - s.elapsed * 7.5)
    if (now - s.lastSpawn >= spawnInterval && s.items.length < 12) {
      s.lastSpawn = now
      spawnItem()
    }

    const playerTop = s.h - PLAYER_H - PLAYER_BOTTOM_OFFSET
    const remaining: FallingItem[] = []

    for (const item of s.items) {
      item.y += item.vy * dt
      item.phase += item.freq * dt
      const cx = item.x + Math.sin(item.phase) * item.amp
      item.cx = cx
      const centerY = item.y + 22
      const inBand = centerY >= playerTop && centerY <= playerTop + 56
      const overlapping = Math.abs(cx - s.playerX) < ITEM_HALF_W + PLAYER_HALF_W - 16

      if (inBand && overlapping && s.hearts > 0) {
        const def = (item.kind === 'good' ? GOOD_ITEMS : BAD_ITEMS)[item.defIndex]
        if (item.kind === 'good') {
          s.combo += 1
          s.bestCombo = Math.max(s.bestCombo, s.combo)
          const multiplier = comboMultiplier(s.combo)
          const points = 10 * multiplier
          s.score += points
          setScore(s.score)
          setCombo(s.combo)
          addPopup(cx, playerTop - 4, `+${points}${multiplier > 1 ? ` ×${multiplier}` : ''}`, multiplier > 1 ? 'combo' : 'good')
          speak(`${def.label}: ${def.tip}`, 'good')
          const pitch = 620 + Math.min(360, s.combo * 24)
          beep(pitch, 0, 0.07, 'triangle')
          beep(pitch + 180, 0.06, 0.1, 'triangle')
        } else {
          s.hearts -= 1
          s.combo = 0
          setHearts(s.hearts)
          setCombo(0)
          addPopup(cx, playerTop - 4, 'احترس!', 'bad')
          speak(`${def.label}: ${def.tip}`, 'bad', 2300)
          setShake(true)
          setFlash(true)
          window.setTimeout(() => setShake(false), 400)
          window.setTimeout(() => setFlash(false), 280)
          beep(200, 0, 0.16, 'sawtooth', 0.06)
          beep(120, 0.1, 0.22, 'sawtooth', 0.06)
          if (s.hearts <= 0) break
        }
        continue
      }

      if (item.y > s.h + 24) {
        if (item.kind === 'good' && s.combo > 0) {
          s.combo = 0
          setCombo(0)
        }
        continue
      }
      remaining.push(item)
    }

    s.items = remaining
    setFrameTick((tick) => (tick + 1) % 1000000)

    if (s.hearts <= 0) {
      finishGame()
      return
    }
    rafRef.current = requestAnimationFrame(frame)
  }

  function pointerX(clientX: number) {
    const element = fieldRef.current
    if (!element) return 0
    return clientX - element.getBoundingClientRect().left
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!stateRef.current.running || stateRef.current.paused) return
    draggingRef.current = true
    event.currentTarget.setPointerCapture?.(event.pointerId)
    stateRef.current.moveLeft = false
    stateRef.current.moveRight = false
    stateRef.current.targetX = pointerX(event.clientX)
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const s = stateRef.current
    if (!s.running || s.paused) return
    if (event.pointerType === 'mouse' || draggingRef.current) {
      s.moveLeft = false
      s.moveRight = false
      s.targetX = pointerX(event.clientX)
    }
  }

  function handlePointerEnd() {
    draggingRef.current = false
  }

  function holdLeft(active: boolean) {
    stateRef.current.moveLeft = active
    if (active) stateRef.current.targetX = null
  }

  function holdRight(active: boolean) {
    stateRef.current.moveRight = active
    if (active) stateRef.current.targetX = null
  }

  const s = stateRef.current
  const playerTop = fieldSize.h > 0 ? fieldSize.h - PLAYER_H - PLAYER_BOTTOM_OFFSET : 0
  const playerX = fieldSize.w > 0 ? s.playerX : fieldSize.w / 2
  const bubbleX = fieldSize.w > 0 ? clamp(playerX, 116, Math.max(116, fieldSize.w - 116)) : 0
  const multiplier = comboMultiplier(combo)
  const bubbleTone =
    speech.tone === 'good'
      ? 'border-verdict-safe/45 bg-[#0b1f1c] text-verdict-safe'
      : speech.tone === 'bad'
        ? 'border-verdict-critical/50 bg-[#26101a] text-verdict-critical'
        : 'border-primary/35 bg-[#0d1730] text-foreground'

  return (
    <div className="space-y-5">
      <section className="card-surface overflow-hidden" aria-label="لعبة حارس البيانات">
        {/* HUD */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-verdict-medium/30 bg-verdict-medium/10 px-3 py-1.5">
              <Trophy className="size-4 text-verdict-medium" aria-hidden="true" />
              <span className="text-[11px] font-medium text-muted-foreground">النقاط</span>
              <span className="min-w-7 text-center text-base font-extrabold text-foreground" aria-label={`النقاط ${score}`}>
                {score}
              </span>
            </div>
            {combo >= 2 && (
              <div className="flex items-center gap-1 rounded-xl border border-verdict-high/35 bg-verdict-high/10 px-2.5 py-1.5 text-xs font-bold text-verdict-high">
                <Flame className="size-3.5" aria-hidden="true" />
                {combo} متتالية {multiplier > 1 ? `· ×${multiplier}` : ''}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1.5 rounded-xl border border-border bg-surface-1/60 px-2.5 py-1.5 text-xs text-muted-foreground sm:flex">
              <Gauge className="size-3.5 text-primary" aria-hidden="true" />
              المرحلة {level}
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-border bg-surface-1/60 px-2.5 py-1.5" aria-label={`القلوب المتبقية ${hearts}`}>
              {Array.from({ length: START_HEARTS }).map((_, heartIndex) => (
                <Heart
                  key={heartIndex}
                  className={`size-4.5 transition-all ${
                    heartIndex < hearts ? 'scale-110 fill-current text-verdict-critical' : 'text-muted-foreground/30'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-1/60 text-muted-foreground transition-colors hover:text-foreground"
            >
              {muted ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
            </button>
            {(phase === 'playing' || phase === 'paused') && (
              <button
                type="button"
                onClick={togglePause}
                aria-label={phase === 'paused' ? 'استئناف اللعبة' : 'إيقاف اللعبة مؤقتًا'}
                className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-1/60 text-muted-foreground transition-colors hover:text-foreground"
              >
                {phase === 'paused' ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>

        {/* Playfield */}
        <div className="p-3 sm:p-5">
          <div
            ref={fieldRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onPointerLeave={handlePointerEnd}
            role="application"
            aria-label="ساحة اللعبة: حرّك الدرع يمينًا ويسارًا والتقط عناصر الأمان وتجنّب عناصر الخطر"
            className="grid-pattern relative h-[440px] w-full touch-none overflow-hidden rounded-[26px] border border-border bg-gradient-to-b from-[#0b1230] via-[#080d20] to-[#050813] select-none sm:h-[540px]"
            style={{ touchAction: 'none' }}
          >
            {/* soft floor glow */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-primary/15 to-transparent"
              aria-hidden="true"
            />

            <div
              className="absolute inset-0"
              style={{ animation: shake ? 'game-shake 0.4s ease' : undefined }}
            >
              {/* Falling items */}
              {fieldSize.w > 0 &&
                s.items.map((item) => {
                  const def = (item.kind === 'good' ? GOOD_ITEMS : BAD_ITEMS)[item.defIndex]
                  const Icon = def.icon
                  return (
                    <div
                      key={item.id}
                      data-item-kind={item.kind}
                      data-item-x={Math.round(item.cx)}
                      data-item-y={Math.round(item.y)}
                      className="absolute left-0 top-0 flex flex-col items-center gap-1 will-change-transform"
                      style={{
                        width: ITEM_BOX_W,
                        transform: `translate3d(${item.cx - ITEM_BOX_W / 2}px, ${item.y}px, 0)`,
                      }}
                    >
                      <span
                        className={`flex size-11 items-center justify-center rounded-full border-2 backdrop-blur-sm ${
                          item.kind === 'good'
                            ? 'border-verdict-safe/75 bg-verdict-safe/15 text-verdict-safe shadow-[0_0_18px_rgba(52,227,168,0.35)]'
                            : 'border-verdict-critical/80 bg-verdict-critical/15 text-verdict-critical shadow-[0_0_18px_rgba(255,92,122,0.4)]'
                        }`}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[11px] font-bold leading-tight ${
                          item.kind === 'good'
                            ? 'border-verdict-safe/25 bg-background/85 text-verdict-safe'
                            : 'border-verdict-critical/25 bg-background/85 text-verdict-critical'
                        }`}
                      >
                        {def.label}
                      </span>
                    </div>
                  )
                })}

              {/* Popups */}
              {popups.map((popup) => (
                <span
                  key={popup.id}
                  className={`pointer-events-none absolute z-20 text-sm font-extrabold animate-[game-pop_0.9s_ease-out_forwards] ${
                    popup.tone === 'good'
                      ? 'text-verdict-safe'
                      : popup.tone === 'combo'
                        ? 'text-verdict-medium'
                        : 'text-verdict-critical'
                  }`}
                  style={{ left: popup.x, top: popup.y }}
                >
                  {popup.text}
                </span>
              ))}

              {/* Speech bubble */}
              {(phase === 'playing' || phase === 'paused') && fieldSize.w > 0 && (
                <div
                  className="pointer-events-none absolute z-10"
                  style={{ left: bubbleX, bottom: PLAYER_H + PLAYER_BOTTOM_OFFSET + 12, transform: 'translateX(-50%)' }}
                >
                  <p
                    className={`w-max max-w-[210px] rounded-2xl border px-3 py-1.5 text-center text-[11px] font-semibold leading-snug shadow-lg ${bubbleTone}`}
                  >
                    {speech.text}
                  </p>
                </div>
              )}

              {/* Player shield mascot */}
              {fieldSize.w > 0 && (
                <div
                  className="absolute left-0 top-0 will-change-transform"
                  style={{
                    width: PLAYER_HALF_W * 2,
                    height: PLAYER_H,
                    transform: `translate3d(${playerX - PLAYER_HALF_W}px, ${playerTop}px, 0)`,
                  }}
                >
                  <div
                    className="brand-gradient relative flex size-full flex-col items-center justify-start rounded-[46%_46%_50%_50%/34%_34%_62%_62%] pt-4 shadow-[0_0_34px_rgba(0,213,255,0.5)] ring-2 ring-white/25"
                    aria-hidden="true"
                  >
                    <span className="flex gap-3">
                      <span className="size-2 rounded-full bg-[#04121f]" />
                      <span className="size-2 rounded-full bg-[#04121f]" />
                    </span>
                    <span className="mt-1.5 h-2 w-4 rounded-b-full border-b-[3px] border-[#04121f]" />
                    <ShieldCheck className="mt-2 size-6 text-[#04121f]" strokeWidth={2.4} />
                  </div>
                  <div className="absolute -bottom-2 left-1/2 h-2.5 w-16 -translate-x-1/2 rounded-full bg-primary/40 blur-[6px]" />
                </div>
              )}
            </div>

            {/* Damage flash */}
            <div
              className={`pointer-events-none absolute inset-0 z-20 bg-verdict-critical/25 transition-opacity duration-200 ${
                flash ? 'opacity-100' : 'opacity-0'
              }`}
              aria-hidden="true"
            />

            {/* Idle overlay */}
            {phase === 'idle' && (
              <div className="absolute inset-0 z-30 overflow-y-auto bg-[#050813]/85 backdrop-blur-sm">
                <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
                <div className="my-auto w-full max-w-md rounded-3xl border border-primary/25 bg-surface-1/90 p-3.5 text-center shadow-2xl sm:p-6">
                  <span className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary animate-[game-bob_2.4s_ease-in-out_infinite] sm:mb-3 sm:size-14">
                    <ShieldCheck className="size-6 sm:size-7" aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-extrabold sm:text-xl">حارس البيانات</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    التقط عناصر الأمان المتساقطة وتجنّب الفيروسات والمحتالين!
                  </p>

                  <div className="mt-3 grid gap-1.5 text-start text-[11px] sm:mt-4 sm:gap-2 sm:text-xs">
                    <div className="flex items-center gap-2 rounded-xl border border-verdict-safe/25 bg-verdict-safe/[0.07] px-2.5 py-1.5 sm:gap-2.5 sm:px-3 sm:py-2">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-verdict-safe/50 bg-verdict-safe/15 text-verdict-safe sm:size-8">
                        <KeyRound className="size-3.5 sm:size-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-bold text-verdict-safe">التقط عناصر الأمان</span>
                        كلمة مرور قوية، تحديث، تحقق بخطوتين، نسخة احتياطية… وكل واحدة تساوي 10 نقاط أو أكثر!
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-verdict-critical/25 bg-verdict-critical/[0.07] px-2.5 py-1.5 sm:gap-2.5 sm:px-3 sm:py-2">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-verdict-critical/50 bg-verdict-critical/15 text-verdict-critical sm:size-8">
                        <Bug className="size-3.5 sm:size-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-bold text-verdict-critical">تجنّب عناصر الخطر</span>
                        رابط تصيد، فيروس، محتال، جائزة وهمية… لديك 3 قلوب فقط!
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 hidden text-[11px] leading-relaxed text-muted-foreground sm:block">
                    التحكم: الأسهم أو A / D، أو حرّك المؤشر فوق الساحة، أو استخدم زرّي الحركة بالأسفل. زر المسافة للإيقاف
                    المؤقت.
                  </p>

                  {best && (
                    <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-verdict-medium/35 bg-verdict-medium/10 px-3 py-1 text-[11px] font-bold text-verdict-medium sm:text-xs">
                      <Trophy className="size-3.5" aria-hidden="true" /> أفضل نتيجة لك: {best.score} نقطة
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={startGame}
                    className="brand-gradient mt-3 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3 text-base font-extrabold text-[#04121f] transition-transform hover:scale-[1.02] active:scale-[0.98] sm:mt-4 sm:py-3.5"
                  >
                    <Play className="size-5" aria-hidden="true" /> ابدأ اللعب
                  </button>
                </div>
                </div>
              </div>
            )}

            {/* Paused overlay */}
            {phase === 'paused' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050813]/80 p-4 backdrop-blur-sm">
                <div className="w-full max-w-xs rounded-3xl border border-border bg-surface-1/95 p-5 text-center shadow-2xl">
                  <Pause className="mx-auto mb-2 size-8 text-primary" aria-hidden="true" />
                  <h2 className="text-lg font-extrabold">اللعبة متوقفة</h2>
                  <p className="mt-1 text-xs text-muted-foreground">خذ نفسًا… ثم أكمل حماية البيانات.</p>
                  <button
                    type="button"
                    onClick={resumeGame}
                    className="brand-gradient mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold text-[#04121f]"
                  >
                    <Play className="size-4" aria-hidden="true" /> استئناف
                  </button>
                </div>
              </div>
            )}

            {/* Game over overlay */}
            {phase === 'over' && final && (
              <div className="absolute inset-0 z-30 overflow-y-auto bg-[#050813]/88 backdrop-blur-sm">
                <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
                <div className="w-full max-w-sm rounded-3xl border border-primary/25 bg-surface-1/95 p-5 text-center shadow-2xl">
                  <span className="mx-auto mb-2 flex size-14 items-center justify-center rounded-2xl border border-verdict-medium/35 bg-verdict-medium/10 text-verdict-medium">
                    <Trophy className="size-7" aria-hidden="true" />
                  </span>
                  <h2 className="text-xl font-extrabold">انتهت الجولة!</h2>
                  <p className="mt-1 text-xs text-muted-foreground">أحسنت، هذه نتيجة هذه الجولة:</p>
                  <p className="mt-2 text-4xl font-extrabold text-gradient">{final.score}</p>
                  <p className="text-xs text-muted-foreground">نقطة</p>

                  {final.record && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-verdict-medium/40 bg-verdict-medium/10 px-3 py-1 text-xs font-bold text-verdict-medium">
                      <Sparkles className="size-3.5" aria-hidden="true" /> رقم قياسي جديد!
                    </p>
                  )}

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-border bg-background/50 px-2 py-2">
                      <p className="text-[10px] text-muted-foreground">أطول سلسلة</p>
                      <p className="text-sm font-bold">{final.bestCombo}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/50 px-2 py-2">
                      <p className="text-[10px] text-muted-foreground">المدة</p>
                      <p className="text-sm font-bold">{final.duration} ث</p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/50 px-2 py-2">
                      <p className="text-[10px] text-muted-foreground">أفضل نتيجة</p>
                      <p className="text-sm font-bold">{best ? best.score : '—'}</p>
                    </div>
                  </div>

                  {savedNote && <p className="mt-3 text-xs text-primary">{savedNote}</p>}
                  {saving && <p className="mt-3 text-xs text-muted-foreground">جارٍ حفظ النتيجة…</p>}

                  <button
                    type="button"
                    onClick={startGame}
                    className="brand-gradient mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold text-[#04121f] transition-transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" /> العب مرة أخرى
                  </button>
                </div>
                </div>
              </div>
            )}
          </div>

          {/* Touch / hold controls */}
          <div className="mt-3 flex items-center justify-between gap-3">
            <div dir="ltr" className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture?.(event.pointerId)
                  holdLeft(true)
                }}
                onPointerUp={() => holdLeft(false)}
                onPointerCancel={() => holdLeft(false)}
                onPointerLeave={() => holdLeft(false)}
                disabled={phase !== 'playing'}
                aria-label="تحريك الدرع إلى اليسار"
                className="flex h-12 w-20 items-center justify-center rounded-2xl border border-border bg-surface-1/70 text-primary transition-colors hover:border-primary/40 active:bg-primary/15 disabled:opacity-40"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture?.(event.pointerId)
                  holdRight(true)
                }}
                onPointerUp={() => holdRight(false)}
                onPointerCancel={() => holdRight(false)}
                onPointerLeave={() => holdRight(false)}
                disabled={phase !== 'playing'}
                aria-label="تحريك الدرع إلى اليمين"
                className="flex h-12 w-20 items-center justify-center rounded-2xl border border-border bg-surface-1/70 text-primary transition-colors hover:border-primary/40 active:bg-primary/15 disabled:opacity-40"
              >
                <ArrowRight className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p className="hidden text-start text-[11px] leading-relaxed text-muted-foreground sm:block">
              استخدم الأسهم أو A / D أو حرّك المؤشر فوق الساحة · زر المسافة للإيقاف المؤقت
            </p>
            <p className="text-end text-[11px] text-muted-foreground sm:hidden">استخدم الزرّين أو اسحب إصبعك فوق الساحة</p>
          </div>
        </div>
      </section>

      {phase === 'over' && !signedIn && (
        <GuestNotice
          href="/auth/login?next=/games"
          message="سجّل الدخول لحفظ نتائجك ومتابعة أعلى درجة لك في اللعبة."
        />
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Trophy className="size-4.5 text-verdict-medium" aria-hidden="true" /> أعلى درجة لك
          </h2>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-3xl font-extrabold text-gradient">{best ? best.score : '—'}</p>
              <p className="text-xs text-muted-foreground">نقطة</p>
            </div>
            <div className="text-end text-xs text-muted-foreground">
              <p>أطول سلسلة: {best ? best.combo : '—'}</p>
              <p>جولات محفوظة: {totalPlays}</p>
            </div>
          </div>
          {!signedIn && (
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              سجّل الدخول ليتم حفظ كل جولاتك وأعلى درجة بشكل دائم.
            </p>
          )}
          {signedIn && recentScores.length > 0 && (
            <ul className="mt-4 divide-y divide-border text-sm">
              {recentScores.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="text-xs text-muted-foreground">{formatDate(row.created_at)}</span>
                  <span className="flex items-center gap-2 font-semibold">
                    {row.score}
                    <span className="text-[11px] font-normal text-muted-foreground">
                      (سلسلة {row.best_combo} · {row.duration_seconds} ث)
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface p-5">
          <h2 className="text-base font-bold">ماذا تتعلّم من اللعبة؟</h2>
          <ul className="mt-3 space-y-2.5 text-sm">
            {GOOD_ITEMS.slice(0, 5).map((item) => {
              const Icon = item.icon
              return (
                <li key={item.key} className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border border-verdict-safe/30 bg-verdict-safe/10 text-verdict-safe">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="font-semibold text-foreground">{item.label}: </span>
                    {item.tip}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="card-surface p-5">
          <h2 className="text-base font-bold">تحديات للأبطال</h2>
          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-muted-foreground">
            <li className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span>اجمع 100 نقطة قبل أن تفقد أي قلب!</span>
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span>حافظ على سلسلة 6 التقاطات متتالية للوصول إلى مضاعف النقاط ×3.</span>
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span>اصمد حتى المرحلة الثالثة حيث تتسارع العناصر.</span>
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/phishing"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-1/70 px-3 py-2 text-xs font-medium transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Fish className="size-4" aria-hidden="true" /> جرّب محاكي التصيد
            </Link>
            <Link
              href="/academy"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-1/70 px-3 py-2 text-xs font-medium transition-colors hover:border-primary/40 hover:text-primary"
            >
              تعلّم في الأكاديمية <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
