import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { IconButton } from '@/components/ui/icon-button'
import { Input } from '@/components/ui/input'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { CategoryDot } from '@/features/tasks/task-details'
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useOrderCategories,
  useUpdateCategory,
} from '@/lib/queries'
import type { Category } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'
import { nextColor } from './category-colors'
import { ColorField } from './color-field'
import { moved } from './moved'

export function CategoriesEditor() {
  const categories = useCategories()
  const order = useOrderCategories()
  const sheet = useFormSheet<Category | null>()
  const isEditing = Boolean(sheet.opened?.value)
  const [news, setNews] = useState('')
  const list = categories.data ?? []

  const move = (index: number, step: -1 | 1) => {
    const next = moved(list, index, step)
    if (next === list) return
    order.mutate(next)
    setNews(`${list[index]?.name} is now ${index + step + 1} of ${list.length}`)
  }
  const addCategory = (
    <Button variant="outline" onClick={() => sheet.open(null)}>
      <PlusIcon aria-hidden weight="bold" />
      Add a category
    </Button>
  )

  return (
    <>
      <div className="-mx-5 border-y">
        {categories.isPending ? (
          <LoadingRows label="Loading your categories" />
        ) : !categories.data ? (
          <LoadError
            title="Your categories didn’t load"
            error={categories.error}
            onRetry={() => void categories.refetch()}
          />
        ) : list.length === 0 ? (
          <EmptyState title="No categories yet. Add one, and you can sort your tasks by it." />
        ) : (
          <ol className="divide-y">
            {list.map((category, index) => (
              <CategoryRow
                key={category.id}
                category={category}
                isFirst={index === 0}
                isLast={index === list.length - 1}
                onMove={(step) => move(index, step)}
                onEdit={() => sheet.open(category)}
              />
            ))}
          </ol>
        )}
      </div>
      <p role="status" className="sr-only">
        {news}
      </p>
      {categories.data && <div className="mt-5">{addCategory}</div>}

      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit category' : 'New category'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this category?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard category'}
      >
        {(category) => (
          <CategoryForm
            category={category}
            startColor={nextColor(list.map(({ color }) => color))}
            onDirtyChange={sheet.setIsDirty}
            onDone={sheet.close}
          />
        )}
      </FormSheet>
    </>
  )
}

interface CategoryRowProps {
  category: Category
  isFirst: boolean
  isLast: boolean
  onMove: (step: -1 | 1) => void
  onEdit: () => void
}

function CategoryRow({ category, isFirst, isLast, onMove, onEdit }: CategoryRowProps) {
  const { name, color, openTaskCount: open } = category
  return (
    // The narrowest phones put the buttons under the name, rather than break it up.
    <li className="flex flex-wrap items-center gap-x-3 py-2.5 pr-3 pl-5 sm:pr-4">
      <div className="flex min-w-0 flex-1 basis-32 items-center gap-3">
        <CategoryDot color={color} />
        <div className="min-w-0">
          <p className="font-medium break-words">{name}</p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {open === 0 ? 'Nothing open' : `${open} open`}
          </p>
        </div>
      </div>
      <div className="ml-auto flex">
        {/* Still focusable at the ends of the list, so a keyboard keeps its place there. */}
        <IconButton label={`Move ${name} up`} aria-disabled={isFirst} onClick={() => onMove(-1)}>
          <ArrowUpIcon aria-hidden />
        </IconButton>
        <IconButton label={`Move ${name} down`} aria-disabled={isLast} onClick={() => onMove(1)}>
          <ArrowDownIcon aria-hidden />
        </IconButton>
        <Button variant="outline" size="small" className="ml-1" onClick={onEdit}>
          Edit<span className="sr-only"> {name}</span>
        </Button>
      </div>
    </li>
  )
}

interface CategoryFormProps {
  category: Category | null
  /** The colour a new category starts with. */
  startColor: string
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function CategoryForm({ category, startColor, onDirtyChange, onDone }: CategoryFormProps) {
  const createCategory = useCreateCategory()
  const updateCategory = useUpdateCategory()
  const deleteCategory = useDeleteCategory()
  const form = useForm(
    { name: category?.name ?? '', color: category?.color ?? startColor },
    {
      name: (name) => {
        if (!name.trim()) return 'Name the category.'
        if (name.trim().length > 40) return 'Keep the name to 40 characters or fewer.'
      },
    },
  )

  return (
    <>
      <form
        id="category-form"
        noValidate
        onSubmit={form.submit(async (values) => {
          const body = { name: values.name.trim(), color: values.color }
          if (category) await updateCategory.mutateAsync({ id: category.id, ...body })
          else await createCategory.mutateAsync(body)
          toast.success(category ? 'Changes saved' : `“${body.name}” added`)
          onDone()
        })}
        className="grid flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <Field label="Name" error={form.errors.name}>
          {(control) => (
            <Input
              {...control}
              name="name"
              autoComplete="off"
              data-autofocus={category ? undefined : true}
              required
              value={form.values.name}
              onChange={(event) => {
                form.set('name', event.target.value)
                onDirtyChange(true)
              }}
              onBlur={() => form.blur('name')}
            />
          )}
        </Field>
        <ColorField
          value={form.values.color}
          onChange={(color) => {
            form.set('color', color)
            onDirtyChange(true)
          }}
        />
      </form>
      <FormSheetFooter
        formId="category-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={category ? 'Save changes' : 'Add category'}
      >
        {category && (
          <DeleteButton
            name={category.name}
            noun="category"
            consequence="Its tasks stay, without a category."
            onDelete={() => deleteCategory.mutateAsync(category.id)}
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}
