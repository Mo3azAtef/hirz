import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { analyzeMessage } from '@/lib/services/message-heuristics'
import { aiChat } from '@/lib/services/ai'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 60

const schema = z.object({
  text: z.string().trim().min(15, 'أدخل نص الرسالة كاملًا (15 حرفًا على الأقل).').max(8000, 'النص طويل جدًا (الحد 8000 حرف).'),
  explain: z.boolean().optional().default(true),
})

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`analyze-message:${ip}`, 20, 10 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'تجاوزت حد عدد التحليلات. حاول بعد قليل.' }, { status: 429 })
  }

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة.' }, { status: 400 })
  }

  const analysis = analyzeMessage(parsed.data.text)

  let ai: {
    ok: boolean
    provider?: string
    model?: string
    explanation?: string
    sources?: { title: string; url: string }[]
    message?: string
  } | null = null

  if (parsed.data.explain) {
    const result = await aiChat({
      system: [
        'أنت مساعد حِرْز للتوعية بالأمن السيبراني. مهمتك تفسير نتيجة تحليل رسالة مشبوهة للمستخدم العربي بأسلوب واضح ومهني.',
        'اكتب فقرة قصيرة (4-6 أسطر) تشرح لماذا قد تكون الرسالة تصيدًا أو احتيالًا اعتمادًا على المؤشرات المعطاة فقط.',
        'لا تخترع معلومات غير موجودة، ولا تجزم بهوية المرسل، ولا تطلب من المستخدم إرسال كلمات مرور أو بياناته.',
        'اختم بتوصية عملية واحدة أو اثنتين. لا تستخدم عبارات تسويقية.',
      ].join(' '),
      prompt: [
        `نص الرسالة (قد يحتوي بيانات شخصية — لا تكررها كاملة):\n"""${parsed.data.text.slice(0, 3000)}"""`,
        `\nالمؤشرات المكتشفة آليًا:\n${analysis.indicators.map((item) => `- ${item.label} (${item.severity}): ${item.evidence}`).join('\n') || '- لا توجد مؤشرات قوية'}`,
        `\nالتقييم الآلي: ${analysis.verdictLabel} (درجة ${analysis.score}/100)`,
      ].join('\n'),
      maxTokens: 600,
      temperature: 0.2,
    })

    if (result.ok) {
      ai = {
        ok: true,
        provider: result.provider,
        model: result.model,
        explanation: result.text,
        sources: result.sources,
      }
    } else {
      ai = { ok: false, message: result.message }
    }
  }

  return NextResponse.json({ analysis, ai })
}
