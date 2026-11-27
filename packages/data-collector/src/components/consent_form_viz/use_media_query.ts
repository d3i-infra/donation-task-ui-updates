import { useSyncExternalStore } from 'react'

// Below Tailwind's sm breakpoint: a phone, or the task's frame at that width.
export const PHONE_QUERY = '(max-width: 639.98px)'

/** Whether a media query matches now, following changes (a phone turning sideways). */
export function useMediaQuery (query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
}
