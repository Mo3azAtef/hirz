import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { runUrlScan } from '@/lib/services/scan-url'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 30

const schema = z.object({ url: z.string().trim().min(1, 'أدخل رابطًا.').max(2048, 'الرابط طويل جدًا.') })

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`scan-url:${ip}`, 30, 10 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'تجاوزت حد عدد عمليات فحص الروابط. حاول بعد قليل.' }, { status: 429 })
  }

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'أدخل رابطًا صالحًا.' }, { status: 400 })
  }

  const result = await runUrlScan(parsed.data.url)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })

  return NextResponse.json({ report: result.report })
}
