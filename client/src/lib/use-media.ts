import { useSyncExternalStore } from 'react'

// Seven columns of readable titles need a wide window, and a mouse to hit them with.
const roomy = window.matchMedia('(min-width: 80rem) and (pointer: fine)')

const subscribe = (onChange: () => void) => {
  roomy.addEventListener('change', onChange)
  return () => roomy.removeEventListener('change', onChange)
}

/** Whether the calendar can show titles inside its grid. Otherwise they go in a list. */
export const useRoomyGrid = () => useSyncExternalStore(subscribe, () => roomy.matches)
