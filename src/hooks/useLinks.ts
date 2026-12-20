import { useCallback, useEffect, useState } from 'react'
import { LimitError, NotFoundError, ValidationError, type Repository } from '../lib/repository.ts'
import type { Messages } from '../lib/i18n.ts'
import { reportSave } from '../lib/saveStatus.ts'
import type { Link } from '../lib/types.ts'

export function errorText(m: Messages, error: unknown): string {
  if (error instanceof ValidationError) return m.errors[error.code]
  if (error instanceof LimitError) return m.errors.limit
  if (error instanceof NotFoundError) return m.errors.notFound
  return m.actionFailed
}

export type Status = 'loading' | 'ready' | 'error'

export function useLinks(repo: Repository, m: Messages) {
  const [links, setLinks] = useState<Link[]>([])
  const [status, setStatus] = useState<Status>('loading')

  const init = useCallback(async () => {
    try {
      await repo.start()
      setLinks(await repo.links())
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [repo])

  useEffect(() => {
    ;(async () => {
      await init()
    })()
  }, [init])

  /** Runs a change, then reloads. Returns the message to show when it fails, or null when it worked. */
  const act = useCallback(
    async (change: () => Promise<unknown>): Promise<string | null> => {
      try {
        await change()
        reportSave(true)
        setLinks(await repo.links())
        return null
      } catch (error) {
        const known = error instanceof ValidationError || error instanceof LimitError || error instanceof NotFoundError
        if (!known && repo.mode === 'local') reportSave(false)
        return errorText(m, error)
      }
    },
    [m, repo],
  )

  return {
    links, status, act,
    retry: () => {
      setStatus('loading')
      void init()
    },
    create: (url: string, alias: string) => act(() => repo.create(url, alias)),
    updateUrl: (id: string, url: string) => act(() => repo.updateUrl(id, url)),
    setActive: (id: string, active: boolean) => act(() => repo.setActive(id, active)),
    remove: (id: string) => act(() => repo.remove(id)),
  }
}
