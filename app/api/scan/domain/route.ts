import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { runDomainScan } from '@/lib/services/scan-domain'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 30

const schema = z.object({
  value: z.string().trim().min(1, 'أدخل نطاقًا أو عنوان IP.').max(255, 'القيمة طويلة جدًا.'),
  kind: z.enum(['domain', 'ip']),
})

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`scan-domain:${ip}`, 30, 10 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'تجاوزت حد عدد عمليات الفحص. حاول بعد قليل.' }, { status: 429 })
  }

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة.' }, { status: 400 })
  }

  const result = await runDomainScan(parsed.data.value, parsed.data.kind)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })

  return NextResponse.json({ report: result.report })
}
