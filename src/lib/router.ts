import { useEffect, useState } from 'react'

/** Router mínimo baseado em hash: #/estudar/fracoes */
export function useRoute() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const f = () => { setHash(window.location.hash); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  return { page: parts[0] ?? 'dashboard', param: parts[1] }
}
export const go = (path: string) => { window.location.hash = path }
