'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SCAN_TYPE_LABELS, type ScanType } from '@/lib/types'

export function ActivityChart({ data }: { data: { label: string; scans: number; reports: number }[] }) {
  return (
    <div className="h-64" role="img" aria-label="نشاط الفحوصات والبلاغات خلال آخر 14 يومًا">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: '#93a1c2', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: '#93a1c2', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: '#111931', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
            labelStyle={{ color: '#eef3ff' }}
            formatter={(value, name) => [value, name === 'scans' ? 'فحوصات' : 'بلاغات']}
          />
          <Bar dataKey="scans" fill="#00d5ff" radius={[6, 6, 0, 0]} maxBarSize={18} />
          <Bar dataKey="reports" fill="#b34bff" radius={[6, 6, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ScanTypeChart({ data }: { data: { type: string; count: number }[] }) {
  const chartData = data.map((item) => ({
    label: SCAN_TYPE_LABELS[item.type as ScanType] ?? item.type,
    count: item.count,
  }))
  return (
    <div className="h-64" role="img" aria-label="توزيع أنواع الفحوصات">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fill: '#93a1c2', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={70} tick={{ fill: '#c7d2ea', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: '#111931', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
            labelStyle={{ color: '#eef3ff' }}
            formatter={(value) => [value, 'عدد الفحوصات']}
          />
          <Bar dataKey="count" fill="#793cff" radius={[0, 6, 6, 0]} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
