import { useEffect, useState } from 'react'

/** The latest value, once it has stopped changing for a moment. */
export function useSettled<T>(value: T, delay = 200) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return settled
}
