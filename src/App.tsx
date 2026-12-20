import { useState } from 'react'
import { Admin } from './components/Admin.tsx'
import { FrameBar } from './components/FrameBar.tsx'
import { Redirect } from './components/Redirect.tsx'
import { createRepository, type Repository } from './lib/repository.ts'
import { parseRoute, useHash } from './lib/route.ts'

const goTo = (url: string) => window.location.replace(url)

export function App({ navigate = goTo, makeRepository = createRepository }: { navigate?: (url: string) => void; makeRepository?: () => Repository }) {
  const [repo] = useState(makeRepository)
  const route = parseRoute(useHash())
  return (
    <>
      <FrameBar />
      {route.kind === 'redirect' ? <Redirect key={route.code} repo={repo} code={route.code} navigate={navigate} /> : <Admin repo={repo} />}
    </>
  )
}
