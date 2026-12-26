'use client'

import { useState } from 'react'
import { Eye, Footprints, Radar, ShieldCheck } from 'lucide-react'

const ACTIVITIES = [
  { id: 'photo', label: 'نشرت صورة داخل موقع العمل أو المنزل', trace: 'بيانات الموقع في الصورة (EXIF) قد تكشف عنوانك', active: true, tip: 'أوقف حفظ الموقع في الكاميرا وأزل البيانات الوصفية قبل النشر.' },
  { id: 'comment', label: 'علّقت باسمك الحقيقي في منتدى عام', trace: 'أثر نشط يربط اسمك باهتماماتك وآرائك', active: true, tip: 'راجع ما كتبته باسمك علنًا؛ بعض المواضيع قد تكشف معلومات عن عملك أو أسرتك.' },
  { id: 'app', label: 'منحت تطبيقًا صلاحية الوصول إلى الموقع', trace: 'أثر سلبي: التطبيق يجمع موقعك في الخلفية', active: false, tip: 'اجعل الموقع «أثناء الاستخدام فقط» أو امنحه موقعًا تقريبيًا.' },
  { id: 'browse', label: 'تصفّحت مواقع من دون متصفح خاص', trace: 'أثر سلبي: ملفات تعريف ارتباط وسجل تصفح وأجهزة تتبّع', active: false, tip: 'استخدم متصفحًا بخصوصية محسّنة وراجع أذونات التتبّع.' },
  { id: 'signup', label: 'أنشأت حسابًا ببريدك العادي في خدمة جديدة', trace: 'أثر نشط: بريدك قد يُستخدم لتتبع حساباتك أو التصيد', active: true, tip: 'استخدم بريدًا منفصلًا للتسجيلات غير المهمة.' },
]

export function DigitalFootprint() {
  const [checked, setChecked] = useState<string[]>([])
  const [reviewed, setReviewed] = useState<string[]>([])

  function toggle(list: string[], setList: (next: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id])
  }

  const activeCount = ACTIVITIES.filter((activity) => checked.includes(activity.id)).length

  return (
    <section aria-labelledby="footprint-title" className="space-y-4">
      <div>
        <h2 id="footprint-title" className="flex items-center gap-2 text-lg font-bold">
          <Footprints className="size-5 text-primary" aria-hidden="true" /> دليل البصمة الرقمية
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          بصمتك الرقمية هي مجموع ما تتركه من آثار أثناء استخدام الإنترنت. هناك نوعان: <span className="text-foreground">نشطة</span> تشاركها
          بنفسك (منشورات، تعليقات، تسجيلات)، و<span className="text-foreground">سلبية</span> تُجمع دون أن تقصدها مباشرة (سجل التصفح،
          ملفات تعريف الارتباط، أذونات التطبيقات). اختر الأنشطة التي تنطبق عليك لترى الأثر المحتمل لكل منها.
        </p>
      </div>

      <div className="card-surface p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Eye className="size-4 text-primary" aria-hidden="true" /> أنشطة تترك أثرًا
          </h3>
          <span className="text-xs text-muted-foreground">حددت {activeCount} من {ACTIVITIES.length} أنشطة</span>
        </div>
        <div className="space-y-2.5">
          {ACTIVITIES.map((activity) => {
            const selected = checked.includes(activity.id)
            return (
              <div key={activity.id} className={`rounded-xl border p-3.5 transition-colors ${selected ? 'border-primary/40 bg-primary/[0.06]' : 'border-border bg-surface-1/40'}`}>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggle(checked, setChecked, activity.id)}
                    className="mt-0.5 size-4 shrink-0 accent-[#00d5ff]"
                  />
                  <span className="flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                      {activity.label}
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] ${
                          activity.active
                            ? 'border-primary/30 bg-primary/10 text-primary'
                            : 'border-border bg-muted/60 text-muted-foreground'
                        }`}
                      >
                        بصمة {activity.active ? 'نشطة' : 'سلبية'}
                      </span>
                    </span>
                  </span>
                </label>
                {selected && (
                  <div className="mt-2.5 space-y-1 border-t border-border/70 pt-2.5 text-xs leading-relaxed">
                    <p className="flex items-start gap-1.5 text-verdict-medium">
                      <Radar className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> الأثر المحتمل: {activity.trace}
                    </p>
                    <p className="flex items-start gap-1.5 text-muted-foreground">
                      <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-verdict-safe" aria-hidden="true" /> كيف تقلّله: {activity.tip}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="card-surface p-5 sm:p-6">
        <h3 className="mb-1 text-sm font-semibold">قائمة مراجعة لتقليل آثارك</h3>
        <p className="mb-4 text-xs text-muted-foreground">قائمة محلية للتذكرة فقط ولا تُرسل أو تُحفظ على الخادم.</p>
        <ul className="space-y-2">
          {[
            'ابحث عن اسمك في محرك البحث وتعرّف على المعلومات المتاحة عنك للعامة.',
            'اجعل الحسابات الشخصية خاصة وراجع من يمكنه رؤية منشوراتك القديمة.',
            'راجع الأذونات والأجهزة المرتبطة في حساباتك واحذف ما لا تعرفه.',
            'احذف الحسابات والتطبيقات التي لم تعد تستخدمها.',
            'أوقف حفظ الموقع في الكاميرا وأزل بيانات EXIF قبل نشر الصور.',
            'لا تشارك صور المستندات أو البطاقات أو تذاكر السفر في القصص.',
            'استخدم بريدًا منفصلًا للتسجيلات غير المهمة.',
          ].map((item) => {
            const done = reviewed.includes(item)
            return (
              <li key={item}>
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${done ? 'border-verdict-safe/35 bg-verdict-safe/[0.06] text-verdict-safe' : 'border-border bg-surface-1/40 text-muted-foreground'}`}>
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => {
                      const next = done ? reviewed.filter((entry) => entry !== item) : [...reviewed, item]
                      setReviewed(next)
                    }}
                    className="mt-0.5 size-4 shrink-0 accent-[#00d5ff]"
                  />
                  <span className={done ? 'line-through' : ''}>{item}</span>
                </label>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
