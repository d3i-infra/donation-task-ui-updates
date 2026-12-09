import { useSyncExternalStore } from 'react'

// Below Tailwind's sm breakpoint: a phone, or the task's frame at that width.
export const PHONE_QUERY = '(max-width: 639.98px)'

// The participant asked their system for less motion (WCAG 2.3.3).
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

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
