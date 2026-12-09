import { ReactElement } from 'react'

export type HeadingLevel = 2 | 3 | 4 | 5 | 6

interface HelpTitleProps {
  title: string
  button: ReactElement
  className: string
  // The title's heading level (h2–h6); without it, plain text.
  level?: HeadingLevel
  // The heading's id, so a region can be named after it (aria-labelledby).
  id?: string
}

/**
 * A title with its help button inline after the last word. The last word and
 * the button never wrap apart, so on a narrow screen the button stays with the
 * title text instead of drifting to the far edge of a wrapped title box.
 *
 * As a heading it is named after the title alone (aria-label), so the help
 * button inside it is not read out as part of the title.
 */
export function HelpTitle ({ title, button, className, level, id }: HelpTitleProps): ReactElement {
  const split = title.lastIndexOf(' ') + 1
  const content = (
    <>
      {title.slice(0, split)}
      <span className='whitespace-nowrap'>
        {title.slice(split)}
        {button}
      </span>
    </>
  )
  if (level === undefined) return <div id={id} className={className}>{content}</div>
  const Heading = `h${level}` as const
  return <Heading id={id} className={className} aria-label={title}>{content}</Heading>
}
