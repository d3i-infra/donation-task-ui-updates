import { ReactElement, useContext } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import { LocaleContext } from './locale_context'

const opensNewTab = new TextBundle()
  .add('en', 'opens in a new tab')
  .add('nl', 'opent in een nieuw tabblad')
  .add('de', 'öffnet in einem neuen Tab')
  .add('it', 'si apre in una nuova scheda')
  .add('es', 'se abre en una pestaña nueva')

/**
 * Says to screen readers that a link opens in a new tab (WCAG 3.2.5), at the end of the link's
 * text: "(opens in a new tab)". Sighted users see the link icon or the link styling instead.
 */
export function NewTabNote (): ReactElement {
  const locale = useContext(LocaleContext)
  return <span className='sr-only'> ({resolveText(opensNewTab, locale)})</span>
}
