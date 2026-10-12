import { ReactElement } from 'react'

interface HelpTitleProps {
  title: string
  button: ReactElement
  className: string
}

/**
 * A title with its help button inline after the last word. The last word and
 * the button never wrap apart, so on a narrow screen the button stays with the
 * title text instead of drifting to the far edge of a wrapped title box.
 */
export function HelpTitle ({ title, button, className }: HelpTitleProps): ReactElement {
  const split = title.lastIndexOf(' ') + 1
  return (
    <div className={className}>
      {title.slice(0, split)}
      <span className='whitespace-nowrap'>
        {title.slice(split)}
        {button}
      </span>
    </div>
  )
}
