import { type ComponentType, createElement, lazy, Suspense, useState } from 'react'

/** The code for a page didn't arrive: no connection, or a newer version has replaced the file. */
export class PageLoadError extends Error {
  constructor(cause: unknown) {
    super('The code for this page didn’t load', { cause })
    this.name = 'PageLoadError'
  }
}

export type LazyPage = ComponentType & {
  /** Fetches the code ahead of time. A failure is ignored: opening the page tries again. */
  preload: () => Promise<void>
}

/** A page whose code is fetched when it is first opened. `Opening` shows until it's there. */
export function lazyPage(load: () => Promise<ComponentType>, Opening: ComponentType): LazyPage {
  let loaded: ComponentType | undefined
  let pending = fetchOnOpen()

  function fetchOnOpen() {
    return lazy(async () => {
      try {
        loaded = await load()
        return { default: loaded }
      } catch (error) {
        // React keeps the result of a lazy component, so the next visit needs a fresh one.
        pending = fetchOnOpen()
        throw new PageLoadError(error)
      }
    })
  }

  function Page() {
    // Code that is already here is drawn at once, without a flash of `Opening`. The choice is made
    // once per visit: changing it later would throw away what the page has in its state.
    const [content] = useState(() => ({ Component: loaded ?? pending }))
    return createElement(
      Suspense,
      { fallback: createElement(Opening) },
      createElement(content.Component),
    )
  }

  const preload = async () => {
    try {
      loaded = await load()
    } catch {
      // Nothing to tell: nobody has asked for this page yet.
    }
  }
  return Object.assign(Page, { preload })
}
