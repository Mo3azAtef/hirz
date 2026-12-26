import Link from 'next/link'
import type { ReactNode } from 'react'

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let index = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`
    if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-primary" dir="ltr">
          {token.slice(1, -1)}
        </code>,
      )
    } else {
      const label = token.slice(1, token.indexOf(']'))
      const url = token.slice(token.indexOf('(') + 1, -1)
      const external = url.startsWith('http')
      if (external) {
        nodes.push(
          <a
            key={key}
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
            dir="ltr"
          >
            {label}
          </a>,
        )
      } else {
        nodes.push(
          <Link key={key} href={url} className="text-primary underline decoration-primary/40 underline-offset-2">
            {label}
          </Link>,
        )
      }
    }
    lastIndex = pattern.lastIndex
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

/**
 * Renders the small, predictable markdown subset produced by HIRZ prompts and
 * lesson content. No raw HTML is ever injected.
 */
export function RichText({ content, className = '' }: { content: string; className?: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null

  function flushList() {
    if (!list) return
    const key = `list-${blocks.length}`
    if (list.ordered) {
      blocks.push(
        <ol key={key} className="my-3 list-decimal space-y-1.5 ps-5 text-sm leading-relaxed text-muted-foreground">
          {list.items.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </ol>,
      )
    } else {
      blocks.push(
        <ul key={key} className="my-3 list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-muted-foreground">
          {list.items.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </ul>,
      )
    }
    list = null
  }

  lines.forEach((raw, i) => {
    const line = raw.trimEnd()
    const trimmed = line.trim()

    if (!trimmed) {
      flushList()
      return
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed)
    if (heading) {
      flushList()
      const level = heading[1].length
      const text = heading[2]
      const cls =
        level <= 2
          ? 'mt-5 mb-2 text-lg font-bold text-foreground'
          : 'mt-4 mb-1.5 text-base font-semibold text-foreground'
      blocks.push(
        <p key={`h-${i}`} className={cls}>
          {renderInline(text, `h-${i}`)}
        </p>,
      )
      return
    }

    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    const unordered = /^\s*[-*•]\s+(.*)$/.exec(line)
    if (ordered || unordered) {
      const isOrdered = Boolean(ordered)
      const item = (ordered?.[1] ?? unordered?.[1] ?? '').trim()
      if (!list || list.ordered !== isOrdered) {
        flushList()
        list = { ordered: isOrdered, items: [] }
      }
      list.items.push(item)
      return
    }

    if (/^>\s?/.test(trimmed)) {
      flushList()
      blocks.push(
        <blockquote
          key={`q-${i}`}
          className="my-3 border-s-2 border-primary/50 bg-primary/[0.05] px-4 py-2 text-sm leading-relaxed text-muted-foreground"
        >
          {renderInline(trimmed.replace(/^>\s?/, ''), `q-${i}`)}
        </blockquote>,
      )
      return
    }

    flushList()
    blocks.push(
      <p key={`p-${i}`} className="my-2 text-sm leading-relaxed text-muted-foreground">
        {renderInline(trimmed, `p-${i}`)}
      </p>,
    )
  })
  flushList()

  return <div className={className}>{blocks}</div>
}
