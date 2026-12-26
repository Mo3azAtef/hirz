import { Bot, Lock, Newspaper, Shield, ShieldCheck, Users, type LucideIcon } from 'lucide-react'

export const COURSE_ICONS: Record<string, LucideIcon> = {
  shield: Shield,
  users: Users,
  newspaper: Newspaper,
  bot: Bot,
  lock: Lock,
  'shield-check': ShieldCheck,
}

export const LEVEL_LABELS: Record<string, string> = {
  beginner: 'مبتدئ',
  intermediate: 'متوسط',
  advanced: 'متقدم',
}

export const ACCENTS: Record<string, { icon: string; bar: string; badge: string }> = {
  cyan: {
    icon: 'border-primary/30 bg-primary/10 text-primary',
    bar: 'bg-primary',
    badge: 'border-primary/35 bg-primary/10 text-primary',
  },
  blue: {
    icon: 'border-brand-blue/35 bg-brand-blue/10 text-brand-blue',
    bar: 'bg-brand-blue',
    badge: 'border-brand-blue/35 bg-brand-blue/10 text-brand-blue',
  },
  violet: {
    icon: 'border-brand-violet/40 bg-brand-violet/10 text-brand-violet',
    bar: 'bg-brand-violet',
    badge: 'border-brand-violet/40 bg-brand-violet/10 text-brand-violet',
  },
  magenta: {
    icon: 'border-brand-magenta/40 bg-brand-magenta/10 text-brand-magenta',
    bar: 'bg-brand-magenta',
    badge: 'border-brand-magenta/40 bg-brand-magenta/10 text-brand-magenta',
  },
}

export interface CourseRow {
  id: string
  slug: string
  title: string
  subtitle: string | null
  description: string | null
  level: string
  accent: string
  icon: string
  order_index: number
  published: boolean
}

export interface LessonRow {
  id: string
  course_id: string
  slug: string
  title: string
  summary: string | null
  content: string
  duration_minutes: number
  order_index: number
  published: boolean
}

export interface QuizQuestionRow {
  id: string
  course_id: string
  lesson_id: string | null
  question: string
  options: string[]
  correct_index: number
  explanation: string
  order_index: number
}
