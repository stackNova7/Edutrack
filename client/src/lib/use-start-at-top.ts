import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

const PLACE_KEY = 'edutrack-place'

// On a reload the browser returns to the same place by itself, but gives up when the code that
// draws the page is still on its way. This tab then remembers the place instead.
window.addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(PLACE_KEY, `${window.scrollY} ${window.location.href}`)
  } catch {
    // Where storage is blocked, a reload starts at the top.
  }
})

function savedPlace() {
  try {
    const [top, address] = sessionStorage.getItem(PLACE_KEY)?.split(' ') ?? []
    return address === window.location.href ? Number(top) : null
  } catch {
    return null
  }
}

/** Does what the browser couldn't do yet when the address was opened. */
function returnToPlace() {
  if (window.scrollY > 0) return
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  const top = visit?.type === 'reload' ? savedPlace() : null
  if (top !== null) {
    window.scrollTo({ top, behavior: 'instant' })
  } else if (window.location.hash) {
    const part = document.getElementById(window.location.hash.slice(1))
    part?.scrollIntoView({ behavior: 'instant' })
  }
}

let isFirstPage = true

/**
 * Opens each page at its top, or at the part its address names, for the eyes and for screen
 * readers. Going back is left to the browser, which returns to where the person was. The page's
 * content needs the id "main".
 */
export function useStartAtTop() {
  const { pathname, hash } = useLocation()
  const navigation = useNavigationType()
  useEffect(() => {
    if (navigation === 'POP' || hash) return
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname, hash, navigation])

  useEffect(() => {
    if (isFirstPage) returnToPlace()
    isFirstPage = false
  }, [])
}
