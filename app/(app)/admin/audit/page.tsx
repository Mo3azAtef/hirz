import { Activity } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'سجل التدقيق' }

interface AuditRow {
  id: string
  actor_id: string | null
  action: string
  target_type: string | null
  target_id: string | null
  details: Record<string, unknown>
  created_at: string
}

export default async function AdminAuditPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('admin_audit_logs')
    .select('id, actor_id, action, target_type, target_id, details, created_at')
    .order('created_at', { ascending: false })
    .limit(150)

  const logs = (data as AuditRow[] | null) ?? []

  return (
    <div>
      <PageHeader
        icon={Activity}
        eyebrow="سجل التدقيق"
        title="العمليات الإدارية الحساسة"
        description="كل تغيير في أدوار المستخدمين أو حالتهم يُسجَّل تلقائيًا في هذه القائمة عبر دوال قاعدة البيانات، مع هوية المنفّذ والهدف والتفاصيل والوقت. السجل متاح للمدير فقط ولا يمكن حذفه أو تعديله من واجهة التطبيق."
      />

      {logs.length === 0 ? (
        <div className="card-surface p-8 text-center text-sm text-muted-foreground">لا توجد عمليات إدارية مسجّلة بعد.</div>
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[720px] text-start text-sm">
            <caption className="sr-only">سجل التدقيق الإداري</caption>
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-medium">العملية</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">المنفّذ</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">الهدف</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">التفاصيل</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">الوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="px-4 py-3 font-mono text-xs text-primary" dir="ltr">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 font-mono text-[10px] text-muted-foreground" dir="ltr">
                    {log.actor_id ? log.actor_id.slice(0, 8) : 'system'}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {log.target_type} {log.target_id ? `#${log.target_id.slice(0, 8)}` : ''}
                  </td>
                  <td className="px-4 py-3 font-mono text-[10px] text-muted-foreground" dir="ltr">
                    {JSON.stringify(log.details)}
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap text-muted-foreground">
                    {new Date(log.created_at).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
