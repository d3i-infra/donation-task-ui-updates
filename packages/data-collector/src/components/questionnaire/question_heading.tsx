import { ReactElement } from 'react'

/**
 * A question's text as a heading (h2, under the page's title), so screen-reader users can move
 * from question to question; its answers are named after it by its id. Looks like feldspar's
 * Title3, which was a div.
 */
export function QuestionHeading ({ id, text }: { id: string, text: string }): ReactElement {
  return (
    <h2 id={id} className='text-title5 font-title5 sm:text-title4 sm:font-title4 lg:text-title3 lg:font-title3 text-grey1 mb-3 md:mb-5 lg:mb-6'>
      {text}
    </h2>
  )
}
