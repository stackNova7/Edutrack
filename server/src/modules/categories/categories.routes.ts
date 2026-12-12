import { Router } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { rethrowAs } from '../../lib/prisma-errors.js'
import { AppError } from '../../utils/app-error.js'
import { assertCompleteOrder, idParam, notFound } from '../../utils/params.js'
import { currentAuth, requireAuth } from '../auth/require-auth.js'
import { CreateCategorySchema, OrderSchema, UpdateCategorySchema } from './categories.schemas.js'

export const MAX_CATEGORIES = 50

const categorySelect = {
  id: true,
  name: true,
  color: true,
  position: true,
  // Open tasks (not completed, not archived): the number a sidebar shows.
  _count: { select: { tasks: { where: { archivedAt: null, status: { not: 'completed' } } } } },
} satisfies Prisma.CategorySelect

type CategoryRow = Prisma.CategoryGetPayload<{ select: typeof categorySelect }>

const toCategoryView = ({ _count, ...category }: CategoryRow) => ({
  ...category,
  openTaskCount: _count.tasks,
})

const categoryExists = () =>
  new AppError(409, 'CATEGORY_EXISTS', 'You already have a category with this name.', {
    name: ['You already have a category with this name.'],
  })

/** Names are unique per person regardless of case: "Exams" and "exams" would be confusing. */
async function nameTaken(userId: string, name: string, exceptId?: string): Promise<boolean> {
  const clash = await prisma.category.findFirst({
    where: {
      userId,
      name: { equals: name, mode: 'insensitive' },
      ...(exceptId !== undefined ? { id: { not: exceptId } } : {}),
    },
    select: { id: true },
  })
  return clash !== null
}

const listCategories = (userId: string) =>
  prisma.category.findMany({
    where: { userId },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: categorySelect,
  })

export function createCategoriesRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const categories = await listCategories(currentAuth(req).userId)
    res.json({ categories: categories.map(toCategoryView) })
  })

  router.post('/', async (req, res) => {
    const { userId } = currentAuth(req)
    const input = CreateCategorySchema.parse(req.body)

    const { _count, _max } = await prisma.category.aggregate({
      where: { userId },
      _count: { _all: true },
      _max: { position: true },
    })
    if (_count._all >= MAX_CATEGORIES) {
      throw new AppError(409, 'LIMIT_REACHED', `You can have up to ${MAX_CATEGORIES} categories.`)
    }
    if (await nameTaken(userId, input.name)) throw categoryExists()

    const category = await prisma.category
      .create({
        data: { userId, ...input, position: (_max.position ?? -1) + 1 },
        select: categorySelect,
      })
      .catch(rethrowAs({ unique: categoryExists }))
    res.status(201).json({ category: toCategoryView(category) })
  })

  // Declared before /:id routes so "order" is never read as an id.
  router.put('/order', async (req, res) => {
    const { userId } = currentAuth(req)
    const { ids } = OrderSchema.parse(req.body)

    const owned = await prisma.category.findMany({ where: { userId }, select: { id: true } })
    assertCompleteOrder(
      ids,
      owned.map((category) => category.id),
      'categories',
    )
    await prisma.$transaction(
      ids.map((id, position) =>
        prisma.category.update({ where: { id, userId }, data: { position } }),
      ),
    )

    const categories = await listCategories(userId)
    res.json({ categories: categories.map(toCategoryView) })
  })

  router.patch('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'category')
    const input = UpdateCategorySchema.parse(req.body)

    if (input.name !== undefined && (await nameTaken(userId, input.name, id))) {
      throw categoryExists()
    }
    const category = await prisma.category
      .update({ where: { id, userId }, data: input, select: categorySelect })
      .catch(rethrowAs({ notFound: () => notFound('category'), unique: categoryExists }))
    res.json({ category: toCategoryView(category) })
  })

  // The category's tasks are kept, without a category (ON DELETE SET NULL).
  router.delete('/:id', async (req, res) => {
    const { userId } = currentAuth(req)
    const id = idParam(req.params.id, 'category')

    const { count } = await prisma.category.deleteMany({ where: { id, userId } })
    if (count === 0) throw notFound('category')
    res.status(204).end()
  })

  return router
}
