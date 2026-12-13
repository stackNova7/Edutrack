import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { prerender } from 'react-dom/static.edge'
import { describe, expect, it, vi } from 'vitest'
import { lazyPage, PageLoadError } from '../src/app/lazy-page'

const Calendar = () => 'Calendar'
const Opening = () => 'Opening…'
const dropped = () => Promise.reject(new TypeError('Failed to fetch'))

/** Draws the page as it is right now. */
const drawNow = (page: ReturnType<typeof lazyPage>) => renderToStaticMarkup(createElement(page))

/** Opens the page and waits for its code. Errors are kept, as the app's error page would. */
async function open(page: ReturnType<typeof lazyPage>) {
  const errors: unknown[] = []
  const { prelude } = await prerender(createElement(page), {
    onError: (error) => void errors.push(error),
  })
  return { text: await new Response(prelude).text(), errors }
}

describe('lazyPage', () => {
  it('shows that the page is opening until its code is there', async () => {
    const page = lazyPage(() => Promise.resolve(Calendar), Opening)
    expect(drawNow(page)).toContain('Opening…')
    expect((await open(page)).text).toContain('Calendar')
  })

  it('draws a page that was fetched ahead at once', async () => {
    const load = vi.fn(() => Promise.resolve(Calendar))
    const page = lazyPage(load, Opening)
    expect(load).not.toHaveBeenCalled()
    await page.preload()
    expect(drawNow(page)).toBe('Calendar')
  })

  it('says when the code didn’t arrive, and fetches it again on the next visit', async () => {
    const load = vi.fn(() => Promise.resolve(Calendar)).mockImplementationOnce(dropped)
    const page = lazyPage(load, Opening)
    const first = await open(page)
    expect(first.errors).toEqual([expect.any(PageLoadError)])
    const second = await open(page)
    expect(second.errors).toEqual([])
    expect(second.text).toContain('Calendar')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('keeps quiet when fetching ahead fails', async () => {
    const load = vi.fn(() => Promise.resolve(Calendar)).mockImplementationOnce(dropped)
    const page = lazyPage(load, Opening)
    await expect(page.preload()).resolves.toBeUndefined()
    const visit = await open(page)
    expect(visit.errors).toEqual([])
    expect(visit.text).toContain('Calendar')
  })
})
