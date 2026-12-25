import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { notificationSelect, toNotificationView } from './notification.view.js'
import { MarkReadSchema } from './notifications.schemas.js'

const SHOWN = 50

export function createNotificationsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  // The reminders that still hold, newest first.
  router.get('/', async (req, res) => {
    const { userId, timeZone } = currentAuth(req)
    const now = new Date()
    const rows = await prisma.notification.findMany({
      where: { userId },
      orderBy: [{ scheduledAt: 'desc' }, { id: 'desc' }],
      // More than are shown, as those that no longer hold are left out.
      take: SHOWN * 4,
      select: notificationSelect,
    })
    const notifications = rows
      .map((row) => toNotificationView(row, timeZone, now))
      .filter((view) => view !== null)
      .slice(0, SHOWN)
    res.json({ notifications })
  })

  // Ids that aren't the person's own, or were read before, are left alone.
  router.post('/read', async (req, res) => {
    const { userId } = currentAuth(req)
    const { ids } = MarkReadSchema.parse(req.body)
    await prisma.notification.updateMany({
      where: { id: { in: ids }, userId, readAt: null },
      data: { readAt: new Date() },
    })
    res.status(204).end()
  })

  return router
}
