import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, ReactElement, ReactNode } from 'react'
import { resolveFlatText } from '../../locale/text'

// A panel laid over one component on the consent page (a table, a figure),
// opened from a control inside it (ADR-0046). Used for help (help_overlay.tsx)
// and for full cell values (table.tsx).
//
// The panel is laid over the component rather than the page: the task runs in
// the host's iframe, which is sized to its content and scrolled by the host,
// so the part of the frame the participant can see is unknown. A page-level
// dialog could open out of view; one anchored to the component they just
// clicked opens where they are looking.
//
// Put OVERLAY_STACK on the component, OVERLAY_CONTENT on its content and render
// `panel` as the content's sibling. With fit 'grow' the panel shares the
// content's grid cell, so a panel taller than the component grows it instead
// of being clipped. With fit 'scroll' the panel is laid over the component and
// capped at its height, and the text scrolls inside it, so the component keeps
// its size.
//
// While open, the content should be `inert` (nothing under the backdrop can
// take focus) and focus moves into the panel. Only one panel is open at a
// time: opening another closes it. Escape, Close, or a click anywhere outside
// the panel closes it. Focus goes back to the control that opened it after
// Escape, Close or a click on the backdrop, but not after a click elsewhere on
// the page, which would take focus away from what the participant just clicked.

export const OVERLAY_STACK = 'relative grid [grid-template-areas:"overlay-stack"]'
const OVERLAY_STACK_CELL = '[grid-area:overlay-stack] min-w-0'
// isolate: the content's own z-indexes (chart layers, tooltips) stay below the panel.
export const OVERLAY_CONTENT = `${OVERLAY_STACK_CELL} isolate`

// The open panel's close function; opening another panel calls it first.
let closeOpenPanel: ((restoreFocus: boolean) => void) | null = null

interface PanelContent {
  /** Names the panel. */
  title: string
  body: ReactNode
}

export interface OverlayPanel {
  open: boolean
  /** Id of the panel while it is open, for the opener's aria-controls. */
  panelId: string
  /** Open the panel; focus returns to `opener` when it closes. */
  show: (opener: HTMLElement | null, content: PanelContent) => void
  panel: ReactElement | null
}

interface OverlayOptions {
  locale: string
  fit?: 'grow' | 'scroll'
  /**
   * 'top' (default): the panel opens at the top of the component, where a
   * title's help button is. 'opener': it opens level with the row (or element)
   * that opened it, shifted up only as far as needed to stay inside the
   * component, so a value opened from the bottom of a long table shows where
   * the participant clicked.
   */
  align?: 'top' | 'opener'
}

export function useOverlayPanel ({ locale, fit = 'grow', align = 'top' }: OverlayOptions): OverlayPanel {
  const [content, setContent] = useState<PanelContent | null>(null)
  const open = content != null
  const openerRef = useRef<HTMLElement | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const restoreFocus = useRef(false)
  const panelId = useId()
  const titleId = useId()
  const closeLabel = useMemo(() => resolveFlatText(closeTexts, locale), [locale])

  // preventScroll: the host scrolls the frame, and the panel already sits
  // where the participant clicked.
  useEffect(() => {
    if (open) {
      panelRef.current?.focus({ preventScroll: true })
    } else if (wasOpen.current && restoreFocus.current) {
      openerRef.current?.focus({ preventScroll: true })
    }
    wasOpen.current = open
  }, [open])

  useLayoutEffect(() => {
    const backdrop = backdropRef.current
    const panel = panelRef.current
    const opener = openerRef.current
    if (!open || align !== 'opener' || backdrop == null || panel == null || opener == null) return
    // Measured without an offset first, so the room below is that of the
    // component itself and not of a panel already pushed down.
    panel.style.marginTop = '0px'
    const padding = parseFloat(getComputedStyle(backdrop).paddingTop)
    const anchor = opener.closest('tr') ?? opener
    const wanted = anchor.getBoundingClientRect().top - backdrop.getBoundingClientRect().top - padding
    const room = backdrop.clientHeight - 2 * padding - panel.offsetHeight
    panel.style.marginTop = `${Math.max(0, Math.min(wanted, room))}px`
  }, [open, align, content])

  useEffect(() => {
    if (!open) return
    function close (restore: boolean): void {
      restoreFocus.current = restore
      setContent(null)
    }
    closeOpenPanel?.(false)
    closeOpenPanel = close

    // click rather than pointerdown, so starting to scroll the page on a
    // touch screen does not close the panel. Capture phase, so another
    // opener's own click opens its panel after this one has closed.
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
      if (closeOpenPanel === close) closeOpenPanel = null
    }
  }, [open])

  function show (opener: HTMLElement | null, next: PanelContent): void {
    openerRef.current = opener
    setContent(next)
  }

  function closeFromButton (): void {
    restoreFocus.current = true
    setContent(null)
  }

  const panel = content != null
    ? (
      <div
        ref={backdropRef}
        className={`${fit === 'scroll' ? 'absolute inset-0' : OVERLAY_STACK_CELL} z-30 flex items-start justify-center bg-black/50 p-3 rounded-[inherit]`}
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
            <div id={titleId} className='font-bold'>{content.title}</div>
            <button type='button' onClick={closeFromButton} className='font-bold underline cursor-pointer'>
              {closeLabel}
            </button>
          </div>
          <div className='px-5 pb-5 whitespace-pre-line [overflow-wrap:anywhere]'>{content.body}</div>
        </div>
      </div>
      )
    : null

  return { open, panelId, show, panel }
}

// de/it/es are provisional machine translations, like the rest of those locales.
const closeTexts = {
  en: 'Close',
  nl: 'Sluiten',
  de: 'Schließen',
  it: 'Chiudi',
  es: 'Cerrar'
}
