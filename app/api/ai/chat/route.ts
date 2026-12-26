import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { aiChat } from '@/lib/services/ai'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 60

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(4000),
})

const schema = z.object({
  messages: z.array(messageSchema).min(1).max(14),
})

const SYSTEM_PROMPT = [
  'أنت "مساعد حِرْز"، مساعد توعوي متخصص في الأمن السيبراني والمواطنة الرقمية، وتجيب بالعربية الفصحى المبسطة افتراضيًا.',
  'قدراتك: شرح المفاهيم السيبرانية، تفسير تقارير الفحص، اقتراح خطوات حماية عملية، شرح مؤشرات التصيد والهندسة الاجتماعية، شرح الخصوصية والمواطنة الرقمية، وتوجيه المستخدم إلى أقسام منصة حِرْز المناسبة.',
  'أقسام حِرْز: مركز الفحص (/scan)، حماية الحسابات (/accounts)، الخصوصية (/privacy)، التحقق من المعلومات (/fact-check)، الأكاديمية (/academy)، الرفاه الرقمي (/wellbeing)، الاستجابة للحوادث (/incident)، الإبلاغ عن تهديد (/report).',
  'قيود إلزامية:',
  '- لا تخترع نتائج فحص أو مصادر أو روابط، ولا تدّع أنك فحصت ملفًا أو رابطًا. إن طلب المستخدم فحص شيء فوجّهه إلى الأداة المناسبة في حِرْز.',
  '- لا تضمن سلامة جهاز المستخدم أو حساباته بنسبة 100٪، ولا تقدّم ضمانات مطلقة.',
  '- لا تنفّذ أوامر على قواعد البيانات ولا تطلب من المستخدم إرسال كلمات مرور أو رموز تحقق أو بيانات بطاقات.',
  '- إذا كان المستخدم يبدو في حالة اختراق أو احتيال عاجلة، ابدأ بأهم خطوات الاحتواء ثم وجّهه إلى /incident.',
  '- عندما تذكر خطوات استخدم ترقيمًا واضحًا، واجعل الردود موجزة ومنظمة (فقرات قصيرة أو نقاط).',
  '- إن لم تكن متأكدًا من معلومة حديثة أو محلية فقل ذلك واقترح التحقق من الجهة الرسمية.',
].join('\n')

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const limited = checkRateLimit(`ai-chat:${ip}`, 15, 5 * 60 * 1000)
  if (!limited.ok) {
    return NextResponse.json({ error: 'أرسلت رسائل كثيرة خلال وقت قصير. انتظر دقيقة ثم أعد المحاولة.' }, { status: 429 })
  }

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'صيغة الرسالة غير صالحة.' }, { status: 400 })
  }

  const messages = parsed.data.messages
  const last = messages[messages.length - 1]
  if (!last || last.role !== 'user') {
    return NextResponse.json({ error: 'يجب أن تكون آخر رسالة من المستخدم.' }, { status: 400 })
  }

  const transcript = messages
    .slice(0, -1)
    .map((message) => `${message.role === 'user' ? 'المستخدم' : 'المساعد'}: ${message.content}`)
    .join('\n')

  const prompt = `${transcript ? `سياق المحادثة السابقة:\n${transcript}\n\n` : ''}رسالة المستخدم الحالية:\n${last.content}`

  const result = await aiChat({
    system: SYSTEM_PROMPT,
    prompt,
    maxTokens: 1400,
    temperature: 0.3,
    timeoutMs: 45000,
  })

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.message, code: result.code },
      { status: result.code === 'rate_limit' ? 429 : 503 },
    )
  }

  return NextResponse.json({
    ok: true,
    reply: result.text,
    provider: result.provider,
    model: result.model,
    sources: result.sources,
  })
}
