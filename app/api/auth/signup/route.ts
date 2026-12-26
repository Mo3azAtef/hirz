import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

const schema = z.object({
  displayName: z.string().trim().min(2, 'الاسم قصير جدًا').max(60, 'الاسم طويل جدًا'),
  email: z.string().trim().toLowerCase().email('البريد الإلكتروني غير صالح').max(254),
  password: z
    .string()
    .min(8, 'كلمة المرور يجب ألا تقل عن 8 أحرف')
    .max(128, 'كلمة المرور طويلة جدًا'),
})

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`signup:${ip}`, 5, 15 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'محاولات كثيرة لإنشاء الحسابات. حاول بعد قليل.' }, { status: 429 })
  }

  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'بيانات غير صالحة.' },
      { status: 400 },
    )
  }

  const admin = createAdminClient()
  if (!admin) {
    return NextResponse.json({ error: 'خدمة الحسابات غير مهيأة على الخادم.' }, { status: 503 })
  }

  const { displayName, email, password } = parsed.data

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  })

  if (error) {
    console.error('[v0] signup failed:', error.code || error.status)
    if (/already.*(registered|exists)/i.test(error.message) || error.code === 'email_exists') {
      // Do not confirm whether an account exists; give generic guidance.
      return NextResponse.json(
        { error: 'تعذر إنشاء الحساب بهذه البيانات. جرّب تسجيل الدخول أو استخدم بريدًا آخر.' },
        { status: 409 },
      )
    }
    if (error.status === 429) {
      return NextResponse.json({ error: 'الخدمة مشغولة حاليًا. حاول بعد قليل.' }, { status: 429 })
    }
    return NextResponse.json({ error: 'تعذر إنشاء الحساب حاليًا. حاول مرة أخرى.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, userId: data.user?.id }, { status: 201 })
}
