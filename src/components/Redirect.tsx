import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n.ts'
import type { Repository } from '../lib/repository.ts'
import { buttonClass } from './Modal.tsx'

type State = { kind: 'working' } | { kind: 'going'; url: string; host: string } | { kind: 'notFound' } | { kind: 'error' }

/** The page behind `#/r/<code>`: looks the code up (which counts one click), then sends the visitor on. */
export function Redirect({ repo, code, navigate }: { repo: Repository; code: string; navigate: (url: string) => void }) {
  const { m } = useI18n()
  const [state, setState] = useState<State>({ kind: 'working' })
  // StrictMode runs effects twice in development; a visit must count once.
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    ;(async () => {
      try {
        await repo.start()
        const url = await repo.resolve(code)
        if (url === null) return setState({ kind: 'notFound' })
        setState({ kind: 'going', url, host: new URL(url).host })
        navigate(url)
      } catch {
        setState({ kind: 'error' })
      }
    })()
  }, [repo, code, navigate])

  return (
    <main className="mx-auto grid min-h-[60dvh] max-w-[560px] content-center justify-items-start gap-4 px-6 py-10" data-testid="redirect" data-state={state.kind}>
      <p className="text-sm text-muted">{m.redirect.notice}</p>
      {state.kind === 'working' && <output className="text-xl font-bold">{m.redirect.working}</output>}
      {state.kind === 'going' && (
        <>
          <output className="break-all text-xl font-bold">{m.redirect.going(state.host)}</output>
          <a className="break-all text-accent underline" href={state.url} rel="noopener noreferrer">{m.redirect.manual}</a>
        </>
      )}
      {state.kind === 'notFound' && <p className="text-xl font-bold" role="alert">{m.redirect.notFound}</p>}
      {state.kind === 'error' && <p className="text-xl font-bold text-bad" role="alert">{m.redirect.error}</p>}
      {(state.kind === 'notFound' || state.kind === 'error') && <a href="#/" className={buttonClass}>{m.redirect.home}</a>}
    </main>
  )
}
