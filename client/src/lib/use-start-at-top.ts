import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Opens each page at its top, for the eyes and for screen readers. Going back is left to the
 * browser, which returns to where the person was. The page's content needs the id "main".
 */
export function useStartAtTop() {
  const { pathname, hash } = useLocation()
  const navigation = useNavigationType()
  useEffect(() => {
    if (navigation === 'POP' || hash) return
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname, hash, navigation])
}
