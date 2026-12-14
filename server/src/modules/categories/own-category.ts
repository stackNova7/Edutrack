import { prisma } from '../../lib/prisma.js'
import { invalidFields } from '../../utils/app-error.js'

/** A category id from a client must name one of the person's own categories. */
export async function assertOwnCategory(userId: string, categoryId: string | null | undefined) {
  if (categoryId === null || categoryId === undefined) return
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  })
  if (!category) throw invalidFields({ categoryId: ['Choose one of your categories.'] })
}
