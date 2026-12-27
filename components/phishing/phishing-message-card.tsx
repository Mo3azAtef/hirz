import { Link2, Mail, MessageSquare, MessagesSquare, Paperclip } from 'lucide-react'
import { PHISHING_CHANNEL_LABELS, type PhishingMessage } from '@/lib/phishing-sim'

const CHANNEL_ICON = {
  sms: MessageSquare,
  email: Mail,
  chat: MessagesSquare,
} as const

export function PhishingMessageCard({
  message,
  index,
  total,
}: {
  message: PhishingMessage
  index?: number
  total?: number
}) {
  const Icon = CHANNEL_ICON[message.channel]
  const initial = message.senderName.trim().charAt(0) || 'ر'

  return (
    <article
      className="card-surface overflow-hidden"
      aria-label={`${PHISHING_CHANNEL_LABELS[message.channel]} من ${message.senderName}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-1/50 px-4 py-2.5 sm:px-5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <Icon className="size-3.5 text-primary" aria-hidden="true" />
          {PHISHING_CHANNEL_LABELS[message.channel]}
        </span>
        {index !== undefined && total !== undefined && (
          <span className="text-[11px] text-muted-foreground">
            رسالة {index + 1} من {total}
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            className="brand-gradient flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#04121f]"
            aria-hidden="true"
          >
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{message.senderName}</p>
            <p className="truncate text-xs text-muted-foreground">
              <bdi dir="ltr">{message.senderAddress}</bdi>
            </p>
          </div>
        </div>

        {message.subject && <h3 className="mt-4 text-base font-bold leading-relaxed">{message.subject}</h3>}

        <div
          className={`mt-3 rounded-2xl border border-border bg-surface-1/70 px-4 py-3.5 text-sm leading-relaxed text-foreground/90 ${
            message.channel === 'chat' ? 'rounded-ss-md' : ''
          }`}
        >
          <p className="whitespace-pre-line">{message.body}</p>
        </div>

        {(message.link || message.attachment) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.link && (
              <span className="inline-flex max-w-full items-center gap-2 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-muted-foreground">
                <Link2 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate font-mono" dir="ltr">
                  {message.link}
                </span>
              </span>
            )}
            {message.attachment && (
              <span className="inline-flex max-w-full items-center gap-2 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-muted-foreground">
                <Paperclip className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate" dir="ltr">
                  {message.attachment}
                </span>
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
