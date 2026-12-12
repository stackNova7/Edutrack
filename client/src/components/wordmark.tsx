import { cn } from 'cn'

/** The product name as text. EduTrack has no logo yet. */
export const Wordmark = ({ className }: { className?: string }) => (
  <span className={cn('text-xl font-semibold tracking-[-0.04em]', className)}>EduTrack</span>
)
