import { NextResponse, type NextRequest } from 'next/server'

export const runtime = 'nodejs'

const PREFIX_RE = /^[0-9A-F]{5}$/

/**
 * Proxies the HIBP Pwned Passwords k-anonymity range API. Only the first five
 * characters of the SHA-1 hash ever reach this server; the full hash and the
 * password stay in the browser.
 */
export async function GET(request: NextRequest) {
  const prefix = (request.nextUrl.searchParams.get('prefix') || '').toUpperCase()
  if (!PREFIX_RE.test(prefix)) {
    return NextResponse.json({ error: 'البادئة غير صالحة.' }, { status: 400 })
  }

  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: {
        'Add-Padding': 'true',
        'User-Agent': 'HIRZ-PasswordCheck/1.0',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })

    if (response.status === 429) {
      return NextResponse.json({ error: 'خدمة HIBP مشغولة حاليًا. حاول بعد قليل.' }, { status: 429 })
    }
    if (!response.ok) {
      return NextResponse.json({ error: 'تعذر الاتصال بخدمة Have I Been Pwned.' }, { status: 502 })
    }

    const text = await response.text()
    return new NextResponse(text, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return NextResponse.json({ error: 'تعذر الاتصال بخدمة Have I Been Pwned.' }, { status: 502 })
  }
}
