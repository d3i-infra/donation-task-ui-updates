import { ReactElement } from 'react'

interface Props {
  label: string
  onClick: () => void
  // Background and text colour, as in feldspar's buttons: 'bg-primary text-white'.
  color?: string
  // 'primary': a filled button (feldspar's PrimaryButton); 'label': text only (its LabelButton).
  variant?: 'primary' | 'label'
  disabled?: boolean
  // Shows a spinner in place of the label, keeping the button's size; also disables it.
  busy?: boolean
}

/**
 * A native button that looks like feldspar's PrimaryButton or LabelButton (ADR-0059): those are
 * divs without a tabindex, which the keyboard cannot reach. Disabled until it can be used, and
 * marked busy while its action runs.
 */
export function ActionButton ({ label, onClick, color = 'bg-primary text-white', variant = 'primary', disabled = false, busy = false }: Props): ReactElement {
  const look = variant === 'primary'
    ? `rounded ${color} active:shadow-top4px disabled:active:shadow-none`
    : `rounded bg-transparent ${color}`
  return (
    <button
      type='button'
      onClick={onClick}
      disabled={disabled || busy}
      aria-busy={busy}
      className={`relative leading-none font-button text-button px-4 pt-[15px] pb-[15px] cursor-pointer disabled:cursor-default ${disabled && !busy ? 'disabled:opacity-30' : ''} ${look}`}
    >
      {/* Transparent, not hidden, while busy: the label stays the button's name. */}
      <span className={busy ? 'opacity-0' : ''}>{label}</span>
      {busy && (
        <span className='absolute inset-0 flex items-center justify-center' aria-hidden='true'>
          <svg className='w-6 h-6 animate-spin' viewBox='0 0 24 24' fill='none'>
            <circle cx='12' cy='12' r='9' stroke='currentColor' strokeOpacity='0.3' strokeWidth='3' />
            <path d='M21 12a9 9 0 0 0-9-9' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
          </svg>
        </span>
      )}
    </button>
  )
}
