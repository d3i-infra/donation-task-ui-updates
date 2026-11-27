import { ReactElement } from 'react'
import { PropsUICheckBox } from '../types'
import CheckSvg from '../assets/images/check.svg'
import CheckActiveSvg from '../assets/images/check_active.svg'

/**
 * A checkbox drawn with our own icons. It is a real button with the checkbox role, so it is
 * reached with Tab and toggled with Space or Enter, and screen readers announce its name and
 * whether it is checked (WCAG 2.1.1, 4.1.2). `label` names it; there is no unnamed checkbox. The
 * icons are decorative (alt=""): the state is in aria-checked. Its target is at least 24px
 * (WCAG 2.5.8).
 */
export const CheckBox = ({ id, selected, size = 'w-6 h-6', label, onSelect }: PropsUICheckBox): ReactElement => {
  return (
    <button
      type='button'
      id={id}
      role='checkbox'
      aria-checked={selected}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className='flex items-center justify-center min-w-6 min-h-6 rounded cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      <span className={`shrink-0 ${size}`}>
        <img src={CheckSvg} alt='' className={`w-full h-full ${selected ? 'hidden' : ''}`} />
        <img src={CheckActiveSvg} alt='' className={`w-full h-full ${selected ? '' : 'hidden'}`} />
      </span>
    </button>
  )
}
