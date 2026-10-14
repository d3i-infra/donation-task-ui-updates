import { useMemo, useRef, ReactElement } from 'react'
import { resolveFlatText } from '../../locale/text'
import HelpSvg from './assets/images/help.svg'
import { useOverlayPanel } from './overlay_panel'

// Help for one component on the consent page (a table or a figure), opened
// from a button next to its title and shown in an overlay panel over that
// component (overlay_panel.tsx, ADR-0046).

interface HelpOptions {
  /** Title of the component the help is about; names the panel. */
  title: string
  /** Resolved help text; paragraphs separated by blank lines. */
  text: string
  locale: string
  /** 'grow' (default): a long text makes the component taller. 'scroll': the component keeps its size and the text scrolls. */
  fit?: 'grow' | 'scroll'
}

interface Help {
  open: boolean
  button: ReactElement
  panel: ReactElement | null
}

export function useHelp ({ title, text, locale, fit = 'grow' }: HelpOptions): Help {
  const overlay = useOverlayPanel({ locale, fit })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const helpLabel = useMemo(() => resolveFlatText(helpTexts, locale), [locale])

  const button = (
    <button
      ref={buttonRef}
      type='button'
      className='inline-flex align-middle ml-1.5 p-0.5 rounded-full cursor-pointer'
      title={helpLabel}
      aria-label={`${helpLabel} ${title}`}
      aria-expanded={overlay.open}
      aria-controls={overlay.open ? overlay.panelId : undefined}
      onClick={() => overlay.show(buttonRef.current, { title, body: text })}
    >
      <img src={HelpSvg} className='w-5 h-5' alt='' />
    </button>
  )

  return { open: overlay.open, button, panel: overlay.panel }
}

// de/it/es are provisional machine translations, like the rest of those locales.
const helpTexts = {
  en: 'What am I looking at?',
  nl: 'Wat zie ik hier?',
  de: 'Was sehe ich hier?',
  it: 'Che cosa sto guardando?',
  es: '¿Qué estoy viendo?'
}
