import { useSyncExternalStore } from 'react'

export type Route = { kind: 'admin' } | { kind: 'redirect'; code: string }

export function parseRoute(hash: string): Route {
  const match = /^#\/r\/([A-Za-z0-9_-]{1,64})\/?$/.exec(hash)
  return match ? { kind: 'redirect', code: match[1] } : { kind: 'admin' }
}

/** The full address people share for a code: this page plus `#/r/<code>`. */
export function shortUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}#/r/${code}`
}

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash, () => '')
