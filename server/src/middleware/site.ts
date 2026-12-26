import express, { type RequestHandler, Router } from 'express'
import path from 'node:path'

/**
 * Serves the built client from `folder`. Files in /assets have their content in their name, so
 * browsers can keep them for a year. Everything else is checked for a new version each time, or
 * people would stay on the old site after an update.
 */
export function site(folder: string): RequestHandler {
  const router = Router()
  const root = path.resolve(folder)

  router.use(
    '/assets',
    express.static(path.join(root, 'assets'), {
      immutable: true,
      maxAge: '1y',
      index: false,
      // A page still open from before an update asks for files that are gone. It has to hear so.
      fallthrough: false,
    }),
  )
  router.use(
    express.static(root, {
      index: false,
      setHeaders: (res) => res.set('Cache-Control', 'no-cache'),
    }),
  )
  // The client decides what an address shows, so every page is the same file.
  router.get(/^\/(?!api(\/|$))/, (_req, res) => {
    res.set('Cache-Control', 'no-cache').sendFile(path.join(root, 'index.html'))
  })
  return router
}
