import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

const schema = z.object({
  reportType: z.enum([
    'phishing_link',
    'fraud_page',
    'phishing_message',
    'impersonation',
    'fraud_attempt',
    'digital_threat',
    'other',
  ]),
  target: z.string().trim().min(3, 'أدخل الرابط أو وصفًا موجزًا للتهديد (3 أحرف على الأقل).').max(1000, 'النص طويل جدًا.'),
  details: z.string().trim().max(3000, 'التفاصيل طويلة جدًا (الحد 3000 حرف).').optional().default(''),
  isAnonymous: z.boolean().optional().default(false),
})

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`report-threat:${ip}`, 10, 10 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'أرسلت بلاغات كثيرة خلال وقت قصير. حاول لاحقًا.' }, { status: 429 })
  }

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'بيانات البلاغ غير صالحة.' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { error } = await supabase.from('threat_reports').insert({
    report_type: parsed.data.reportType,
    target: parsed.data.target,
    details: parsed.data.details ? parsed.data.details : null,
    is_anonymous: parsed.data.isAnonymous,
    ...(user ? { user_id: user.id } : { user_id: null }),
  })

  if (error) {
    console.error('[v0] threat report insert failed:', error.code)
    return NextResponse.json({ error: 'تعذر إرسال البلاغ حاليًا. حاول مرة أخرى.' }, { status: 500 })
  }

  return NextResponse.json({
    ok: true,
    message: 'تم استلام بلاغك. يراجعه فريق حِرْز ولا يُنشر تلقائيًا كتهديد مؤكد.',
  })
}
