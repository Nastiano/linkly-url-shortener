import { useEffect, useMemo, useState } from 'react'
import { App } from './App.tsx'
import { I18nContext, initialLang, messages, type Lang } from './lib/i18n.ts'
import type { Repository } from './lib/repository.ts'

export function Root({ navigate, makeRepository }: { navigate?: (url: string) => void; makeRepository?: () => Repository }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const value = useMemo(
    () => ({
      lang,
      m: messages[lang],
      setLang: (next: Lang) => {
        setLangState(next)
        try {
          localStorage.setItem('linkly.lang', next)
        } catch {
          // Storage unavailable: the choice lasts for this visit only.
        }
      },
    }),
    [lang],
  )
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  return (
    <I18nContext.Provider value={value}>
      <App navigate={navigate} makeRepository={makeRepository} />
    </I18nContext.Provider>
  )
}
