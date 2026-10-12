import { useEffect, useId, useMemo, useRef, useState, ReactElement } from 'react'
import { resolveFlatText } from '../../locale/text'
import HelpSvg from './assets/images/help.svg'

// Help for one component on the consent page (a table or a figure), opened
// from a button next to its title.
//
// The panel is laid over the component itself rather than the page: the task
// runs in the host's iframe, which is sized to its content and scrolled by the
// host, so the part of the frame the participant can see is unknown. A
// page-level dialog could open out of view; one anchored to the component they
// just clicked opens where they are looking (ADR-0046).
//
// Wrap the component's content in a grid cell with HELP_CONTENT and render
// `panel` as its sibling inside a HELP_STACK container. With fit 'grow' the
// panel shares the content's grid cell, so a panel taller than the component
// grows it instead of being clipped. With fit 'scroll' the panel is laid over
// the component and capped at its height, and the text scrolls inside it, so
// the component keeps its size (figures, whose height is fixed).
//
// While open, the content is `inert` (nothing under the backdrop can take
// focus) and focus moves into the panel. Only one panel is open at a time:
// opening another closes it. Escape, Close, or a click anywhere outside the
// panel closes it. Focus goes back to the button after Escape, Close or a
// click on the backdrop, but not after a click elsewhere on the page, which
// would take focus away from what the participant just clicked.

// The open panel's close function; opening another panel calls it first.
let closeOpenHelp: ((restoreFocus: boolean) => void) | null = null

export const HELP_STACK = 'relative grid [grid-template-areas:"help-stack"]'
// isolate: the content's own z-indexes (chart layers, tooltips) stay below the panel.
export const HELP_STACK_CELL = '[grid-area:help-stack] min-w-0'
export const HELP_CONTENT = `${HELP_STACK_CELL} isolate`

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
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const restoreFocus = useRef(false)
  const panelId = useId()
  const titleId = useId()
  const { helpLabel, closeLabel } = useMemo(() => prepareTexts(locale), [locale])

  // preventScroll: the host scrolls the frame, and the panel already sits
  // where the participant clicked.
  useEffect(() => {
    if (open) {
      panelRef.current?.focus({ preventScroll: true })
    } else if (wasOpen.current && restoreFocus.current) {
      buttonRef.current?.focus({ preventScroll: true })
    }
    wasOpen.current = open
  }, [open])

  useEffect(() => {
    if (!open) return
    function close (restore: boolean): void {
      restoreFocus.current = restore
      setOpen(false)
    }
    closeOpenHelp?.(false)
    closeOpenHelp = close

    // click rather than pointerdown, so starting to scroll the page on a
    // touch screen does not close the panel. Capture phase, so another help
    // button's own click opens its panel after this one has closed.
    function onClick (event: globalThis.MouseEvent): void {
      const target = event.target as Node
      if (panelRef.current?.contains(target) === true) return
      close(backdropRef.current?.contains(target) === true)
    }
    function onKeyDown (event: globalThis.KeyboardEvent): void {
      if (event.key !== 'Escape') return
      const active = document.activeElement
      close(active == null || active === document.body || backdropRef.current?.contains(active) === true)
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('keydown', onKeyDown)
      if (closeOpenHelp === close) closeOpenHelp = null
    }
  }, [open])

  const button = (
    <button
      ref={buttonRef}
      type='button'
      className='inline-flex align-middle ml-1.5 p-0.5 rounded-full cursor-pointer'
      title={helpLabel}
      aria-label={`${helpLabel} ${title}`}
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      onClick={() => setOpen(true)}
    >
      <img src={HelpSvg} className='w-5 h-5' alt='' />
    </button>
  )

  function closeFromButton (): void {
    restoreFocus.current = true
    setOpen(false)
  }

  const panel = open
    ? (
      <div
        ref={backdropRef}
        className={`${fit === 'scroll' ? 'absolute inset-0' : HELP_STACK_CELL} z-30 flex items-start justify-center bg-black/50 p-3 rounded-[inherit]`}
      >
        <div
          ref={panelRef}
          id={panelId}
          role='dialog'
          aria-labelledby={titleId}
          tabIndex={-1}
          // Focused on open, so arrow keys and Page Down scroll a long text.
          className='w-full max-w-[36rem] max-h-full overflow-y-auto overscroll-contain rounded-md bg-grey6 shadow-2xl'
        >
          {/* Sticky, so Close stays in reach while the text scrolls. */}
          <div className='sticky top-0 flex justify-between items-start gap-4 bg-grey6 px-5 pt-5 pb-3'>
            <div id={titleId} className='font-bold'>{title}</div>
            <button type='button' onClick={closeFromButton} className='font-bold underline cursor-pointer'>
              {closeLabel}
            </button>
          </div>
          <div className='px-5 pb-5 whitespace-pre-line'>{text}</div>
        </div>
      </div>
      )
    : null

  return { open, button, panel }
}

function prepareTexts (locale: string) {
  // de/it/es are provisional machine translations, like the rest of those locales.
  const texts = {
    helpLabel: {
      en: 'What am I looking at?',
      nl: 'Wat zie ik hier?',
      de: 'Was sehe ich hier?',
      it: 'Che cosa sto guardando?',
      es: '¿Qué estoy viendo?'
    },
    closeLabel: {
      en: 'Close',
      nl: 'Sluiten',
      de: 'Schließen',
      it: 'Chiudi',
      es: 'Cerrar'
    }
  }
  return {
    helpLabel: resolveFlatText(texts.helpLabel, locale),
    closeLabel: resolveFlatText(texts.closeLabel, locale)
  }
}
