import { PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/menu'
import { useItemSheet } from '@/features/academics/item-sheet-context'
import { useBlockSheet } from '@/features/planner/block-sheet-context'
import { useTaskSheet } from '@/features/tasks/task-sheet-context'
import { longDate } from '@/lib/dates'

interface AddToDayProps {
  date: string
  /** Fills the empty part of a day in the grid, instead of being a button beside a heading. */
  inGrid?: 'month' | 'week'
}

/** Adds something that is due on a day, or plans time on it. */
export function AddToDay({ date, inGrid }: AddToDayProps) {
  const { addTask } = useTaskSheet()
  const { addItem } = useItemSheet()
  const { addBlock } = useBlockSheet()
  const label = `Add to ${longDate(date)}`

  return (
    <Menu>
      <MenuTrigger asChild>
        {inGrid ? (
          <button
            type="button"
            aria-label={label}
            // A month has too many of these to tab past. The day's own link leads to one.
            tabIndex={inGrid === 'month' ? -1 : undefined}
            className={cn(
              'group/add absolute inset-0 flex p-2 -outline-offset-3 transition-colors duration-150 hover:bg-foreground/4 data-[state=open]:bg-foreground/7',
              inGrid === 'month' ? 'items-start justify-end' : 'items-end justify-center pb-3',
            )}
          >
            <PlusIcon
              aria-hidden
              weight="bold"
              className={cn(
                'size-4 text-muted-foreground',
                inGrid === 'month' &&
                  'opacity-0 group-hover/add:opacity-100 group-data-[state=open]/add:opacity-100',
              )}
            />
          </button>
        ) : (
          <Button variant="ghost" size="small" aria-label={label}>
            <PlusIcon aria-hidden weight="bold" />
            Add
          </Button>
        )}
      </MenuTrigger>
      <MenuContent align={inGrid ? 'start' : 'end'}>
        <MenuLabel>{label}</MenuLabel>
        <MenuItem onSelect={() => addTask({ date })}>Task</MenuItem>
        <MenuItem onSelect={() => addItem({ date })}>Coursework</MenuItem>
        <MenuItem onSelect={() => addBlock({ date })}>Time block</MenuItem>
      </MenuContent>
    </Menu>
  )
}
