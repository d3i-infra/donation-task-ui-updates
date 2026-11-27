// Icons for a figure's larger/smaller toggle: arrows pointing out and in, so
// they cannot be mistaken for search or "Read more" (a magnifying glass).

export const largerIcon = (
  <svg className='h-6 w-6' fill='none' stroke='currentColor' strokeWidth='2' viewBox='0 0 24 24' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7' />
  </svg>
)

export const smallerIcon = (
  <svg className='h-6 w-6' fill='none' stroke='currentColor' strokeWidth='2' viewBox='0 0 24 24' aria-hidden='true'>
    <path strokeLinecap='round' strokeLinejoin='round' d='M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7' />
  </svg>
)
