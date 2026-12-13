import { PlusIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useForm } from '@/lib/use-form'

interface QuickAddProps {
  onAdd: (title: string) => Promise<void> | void
}

/** The one-line form for a task that is due today. */
export function QuickAdd({ onAdd }: QuickAddProps) {
  const form = useForm(
    { title: '' },
    {
      title: (title) => {
        if (!title.trim()) return 'Type what you need to do first.'
        if (title.trim().length > 200) return 'Keep the title to 200 characters or fewer.'
      },
    },
  )

  return (
    <form
      noValidate
      className="px-5 pt-4 pb-5"
      onSubmit={form.submit(async ({ title }) => {
        await onAdd(title.trim())
        form.set('title', '')
      })}
    >
      <Field label="Add something for today" error={form.errors.title ?? form.failure}>
        {(control) => (
          <div className="flex gap-2">
            <Input
              {...control}
              name="title"
              autoComplete="off"
              value={form.values.title}
              onChange={(event) => form.set('title', event.target.value)}
            />
            <Button type="submit" variant="outline" aria-disabled={form.isSubmitting}>
              <PlusIcon aria-hidden weight="bold" />
              Add
            </Button>
          </div>
        )}
      </Field>
    </form>
  )
}
