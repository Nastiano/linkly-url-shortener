import { FlaskConical, Link2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLinks } from '../hooks/useLinks.ts'
import { useI18n } from '../lib/i18n.ts'
import type { Repository } from '../lib/repository.ts'
import { MAX_LINKS } from '../lib/rules.ts'
import { useSaveFailed } from '../lib/saveStatus.ts'
import { shortUrl } from '../lib/route.ts'
import type { Link } from '../lib/types.ts'
import { LinkCard } from './LinkCard.tsx'
import { Modal, buttonClass, errorClass, fieldClass, labelClass, primaryClass } from './Modal.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'

const EXAMPLES: [string, string][] = [
  ['https://example.com/docs/getting-started', 'docs-demo'],
  ['https://example.org/pricing?plan=team&utm_source=newsletter', 'pricing-demo'],
  ['https://example.com/blog/2026/why-short-links-matter', 'blog-demo'],
]

function EditForm({ link, onSave, onClose }: { link: Link; onSave: (url: string) => Promise<string | null>; onClose: () => void }) {
  const { m } = useI18n()
  const [url, setUrl] = useState(link.url)
  const [error, setError] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    const failure = await onSave(url)
    if (failure) setError(failure)
    else onClose()
  }
  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <label className={labelClass}>
        {m.editDialog.url}
        <input className={`${fieldClass} font-mono text-sm`} value={url} onChange={(e) => setUrl(e.target.value)} autoComplete="off" spellCheck={false} inputMode="url" />
      </label>
      <p className="text-sm text-muted">{m.editDialog.note}</p>
      {error && <p className={errorClass} role="alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass} onClick={onClose}>{m.cancel}</button>
        <button type="submit" className={primaryClass}>{m.save}</button>
      </div>
    </form>
  )
}

function DeleteForm({ link, onConfirm, onClose }: { link: Link; onConfirm: () => Promise<string | null>; onClose: () => void }) {
  const { m } = useI18n()
  const [error, setError] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    const failure = await onConfirm()
    if (failure) setError(failure)
    else onClose()
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <p>{m.deleteDialog.body(link.code)}</p>
      {error && <p className={errorClass} role="alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass} onClick={onClose}>{m.cancel}</button>
        <button type="submit" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-bad px-4 text-sm font-semibold text-bg hover:brightness-110">{m.delete}</button>
      </div>
    </form>
  )
}

export function Admin({ repo }: { repo: Repository }) {
  const { m } = useI18n()
  const state = useLinks(repo, m)
  const saveFailed = useSaveFailed()
  const [url, setUrl] = useState('')
  const [alias, setAlias] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Link | null>(null)
  const [deleting, setDeleting] = useState<Link | null>(null)
  const atLimit = state.links.length >= MAX_LINKS
  const totalClicks = state.links.reduce((sum, l) => sum + l.clicks, 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const failure = await state.create(url, alias)
    setError(failure)
    if (!failure) {
      setUrl('')
      setAlias('')
    }
  }

  async function addExamples() {
    const failure = await state.act(async () => {
      for (const [target, code] of EXAMPLES) if (!state.links.some((l) => l.code === code)) await repo.create(target, code)
    })
    setError(failure)
  }

  return (
    <div className="mx-auto grid max-w-[960px] grid-cols-[minmax(0,1fr)] gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{m.title}</h1>
          <p className="mt-1 max-w-[56ch] text-muted">{m.tagline}</p>
        </div>
        <ThemeToggle />
      </header>

      <p className="rounded-lg border border-line bg-raised px-3 py-2 text-sm text-muted" data-testid="mode">{repo.mode === 'supabase' ? m.mode.supabase : m.mode.local}</p>
      {saveFailed && <p className="rounded-lg border border-bad px-3 py-2 text-sm text-bad" role="alert">{m.storageFailed}</p>}

      {state.status === 'loading' && <output className="text-muted">{m.loading}</output>}
      {state.status === 'error' && (
        <div className="grid justify-items-start gap-3" role="alert">
          <p className="text-bad">{m.loadFailed}</p>
          <button type="button" className={buttonClass} onClick={state.retry}>{m.retry}</button>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <form onSubmit={submit} className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5" noValidate aria-labelledby="new-title">
            <h2 id="new-title" className="text-lg font-bold">{m.create.title}</h2>
            <label className={labelClass}>
              {m.create.url}
              <input className={`${fieldClass} font-mono text-sm`} value={url} onChange={(e) => setUrl(e.target.value)} autoComplete="off" spellCheck={false} inputMode="url" placeholder="https://example.com/a/very/long/address" aria-describedby="url-hint" />
              <span id="url-hint" className="text-xs font-normal text-muted">{m.create.urlHint}</span>
            </label>
            <label className={labelClass}>
              {m.create.alias}
              <input className={`${fieldClass} font-mono text-sm`} value={alias} onChange={(e) => setAlias(e.target.value)} autoComplete="off" spellCheck={false} maxLength={32} placeholder="my-link" aria-describedby="alias-hint" />
              <span id="alias-hint" className="text-xs font-normal text-muted">{m.create.aliasHint}</span>
            </label>
            {alias.trim() !== '' && <p className="break-all font-mono text-xs text-muted">{shortUrl(alias.trim().toLowerCase())}</p>}
            {error && <p className={errorClass} role="alert">{error}</p>}
            {atLimit && <p className="text-sm text-muted">{m.create.limit}</p>}
            <div><button type="submit" className={primaryClass} disabled={atLimit}><Link2 size={16} aria-hidden="true" />{m.create.submit}</button></div>
          </form>

          <section aria-labelledby="list-title" className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="list-title" className="text-xl font-bold">{m.list.title}</h2>
                {state.links.length > 0 && <p className="text-sm text-muted" data-testid="summary">{m.list.summary(state.links.length, totalClicks)}</p>}
              </div>
              <button type="button" className={buttonClass} onClick={() => void addExamples()} disabled={atLimit}><FlaskConical size={16} aria-hidden="true" />{m.list.examples}</button>
            </div>
            {state.links.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">{m.list.empty}</p>
            ) : (
              <ul className="grid gap-3" data-testid="links">
                {state.links.map((l) => (
                  <LinkCard key={l.id} link={l} onToggle={() => void state.setActive(l.id, !l.active)} onEdit={() => setEditing(l)} onDelete={() => setDeleting(l)} />
                ))}
              </ul>
            )}
            {state.links.some((l) => EXAMPLES.some(([, c]) => c === l.code)) && <p className="text-sm text-muted">{m.list.examplesNote}</p>}
          </section>
        </>
      )}

      <Modal open={editing !== null} title={m.editDialog.title} onClose={() => setEditing(null)}>
        {editing && <EditForm link={editing} onSave={(next) => state.updateUrl(editing.id, next)} onClose={() => setEditing(null)} />}
      </Modal>
      <Modal open={deleting !== null} title={m.deleteDialog.title} onClose={() => setDeleting(null)}>
        {deleting && <DeleteForm link={deleting} onConfirm={() => state.remove(deleting.id)} onClose={() => setDeleting(null)} />}
      </Modal>
    </div>
  )
}
