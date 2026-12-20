import { Copy, Pencil, Power, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { copyText } from '../lib/browser.ts'
import { useI18n } from '../lib/i18n.ts'
import { shortUrl } from '../lib/route.ts'
import type { Link } from '../lib/types.ts'
import { buttonClass } from './Modal.tsx'

function Bars({ link }: { link: Link }) {
  const { m } = useI18n()
  const max = Math.max(1, ...link.last7.map((d) => d.clicks))
  return (
    <div>
      <p className="mb-1 text-xs text-muted">{m.link.last7}</p>
      <ul className="flex h-10 items-end gap-1" data-testid="bars">
        {link.last7.map((d) => (
          <li key={d.day} className="flex h-full flex-1 items-end" title={m.link.dayClicks(d.day, d.clicks)}>
            <span className="sr-only">{m.link.dayClicks(d.day, d.clicks)}</span>
            <span aria-hidden="true" className={`block w-full rounded-sm ${d.clicks > 0 ? 'bg-accent' : 'bg-line'}`} style={{ height: d.clicks > 0 ? `${Math.max(12, (d.clicks / max) * 100)}%` : '4px' }} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function LinkCard({ link, onToggle, onEdit, onDelete }: { link: Link; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const { m } = useI18n()
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null)
  const url = shortUrl(link.code)
  const host = (() => {
    try {
      return new URL(link.url).host
    } catch {
      return ''
    }
  })()

  async function copy() {
    setNote((await copyText(url)) ? { text: m.link.copied, bad: false } : { text: m.link.copyFailed, bad: true })
  }

  return (
    <li className={`grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_14rem] ${link.active ? '' : 'opacity-80'}`} data-testid="link" data-code={link.code} data-active={link.active}>
      <div className="grid min-w-0 content-start gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${link.active ? 'bg-accent text-accent-ink' : 'border border-line text-muted'}`}>{link.active ? m.link.active : m.link.off}</span>
          <span className="text-sm text-muted" data-testid="clicks">{m.link.clicks(link.clicks)}</span>
        </div>
        <p className="text-xs text-muted">{m.link.short}</p>
        <p className="break-all font-mono text-sm font-semibold" data-testid="short">{url}</p>
        <p className="text-xs text-muted">{m.link.goesTo}</p>
        <p className="break-all text-sm" title={link.url}>
          <span className="font-semibold">{host}</span>
          <span className="text-muted">{link.url.slice(link.url.indexOf(host) + host.length).slice(0, 80)}{link.url.length > 80 + host.length ? '…' : ''}</span>
        </p>
        {!link.active && <p className="text-sm text-muted">{m.link.offNote}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" className={buttonClass} onClick={() => void copy()} aria-label={m.link.copyLabel(link.code)}><Copy size={16} aria-hidden="true" />{m.link.copy}</button>
          <button type="button" className={buttonClass} onClick={onToggle} aria-label={link.active ? m.link.turnOffLabel(link.code) : m.link.turnOnLabel(link.code)}><Power size={16} aria-hidden="true" />{link.active ? m.link.turnOff : m.link.turnOn}</button>
          <button type="button" className={`${buttonClass} px-2.5`} onClick={onEdit} aria-label={m.link.editLabel(link.code)} title={m.link.edit}><Pencil size={16} aria-hidden="true" /></button>
          <button type="button" className={`${buttonClass} px-2.5`} onClick={onDelete} aria-label={m.link.deleteLabel(link.code)}><Trash2 size={16} aria-hidden="true" /></button>
          <output className={`text-sm ${note?.bad ? 'text-bad' : 'text-ok'}`} aria-live="polite">{note?.text}</output>
        </div>
      </div>
      <Bars link={link} />
    </li>
  )
}
