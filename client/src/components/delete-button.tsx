import { TrashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { errorMessage } from '@/lib/api'

interface DeleteButtonProps {
  name: string
  /** What it is, in lower case: "task", "lab record". */
  noun: string
  /** What else goes, or stays. */
  consequence: string
  onDelete: () => Promise<unknown>
  onDeleted: () => void
}

/** Deletes something for good, after asking. */
export function DeleteButton({ name, noun, consequence, onDelete, onDeleted }: DeleteButtonProps) {
  const [isAsking, setIsAsking] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const remove = async () => {
    if (isDeleting) return
    setIsDeleting(true)
    try {
      await onDelete()
      toast.success(`“${name}” is deleted`)
      onDeleted()
    } catch (error) {
      toast.error(`“${name}” wasn’t deleted`, { description: errorMessage(error) })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <Button variant="danger" aria-disabled={isDeleting} onClick={() => setIsAsking(true)}>
        <TrashIcon aria-hidden />
        Delete
      </Button>
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title={`Delete “${name}”?`}
        description={consequence}
        cancelLabel={`Keep ${noun}`}
        confirmLabel={`Delete ${noun}`}
        onConfirm={() => void remove()}
      />
    </>
  )
}
