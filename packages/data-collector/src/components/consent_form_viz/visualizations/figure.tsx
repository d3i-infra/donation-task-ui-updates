import {
  VisualizationData, ChartVisualizationData, TextVisualizationData, Table, zVisualizationType,
  DEFAULT_VISUALIZATION_DISPLAY, VISUALIZATION_DISPLAYS, TilesVisualization
} from './types'
import { memo, useEffect, useId, useMemo, useState, ReactElement } from 'react'

import useVisualizationData, { computeSelectionRows } from './visualizationDataFunctions/useVisualizationData'

import RechartsGraph from './figures/recharts_graph'
import VisxWordcloud from './figures/d3_wordcloud'
import Calendar from './figures/calendar'
import { TilesFigure } from './figures/tiles'
import { calendarLabel } from './visualizationDataFunctions/util'
import { figureSummary } from './figure_summary'
import { chartXLabeler } from './visualizationDataFunctions/util'
import { cloudWords } from './figures/cloud_words'
import { largerIcon, smallerIcon } from './zoom_icons'
import { z } from 'zod'
import { Loader } from './ui/loader'
import { resolveFlatText } from '../../../locale/text'
import { useHelp } from '../help_overlay'
import { OVERLAY_STACK, OVERLAY_CONTENT } from '../overlay_panel'
import { HeadingLevel, HelpTitle } from '../help_title'
import { defaultFigureHelp } from '../help_texts'

const doubleTypes = ['wordcloud']
type ShowStatus = 'hidden' | 'visible' | 'double'

// How a figure takes part in filtering the table (ADR-0048).
interface FilterProps {
  // The rows that pass every filter (the whole table when none is active), and one byte per row
  // of the whole table marking them (undefined when none is active).
  filteredTable: Table
  selected: Uint8Array | undefined
  // The values picked in this figure, each a chip under the table's search bar.
  selectedValues: string[]
  // A new pick, with the positions in the whole table's rows of the rows behind it, and whether
  // this figure's picks narrow each other (display "filtered") or widen (display "highlight").
  // `label` is the value as the chip shows it (a calendar key "2021-03" reads "March 2021").
  onAdd: (figureTitle: string, value: string, label: string, rowsInBody: Uint32Array, narrows: boolean) => void
  onRemove: (value: string) => void
}

export interface FigureProps extends FilterProps {
  // The whole table: every row not deleted.
  tableInput: Table
  visualizationInput: any
  locale: string
  // The level of the figure's title: one below its data's title.
  headingLevel?: HeadingLevel
}

export const Figure = ({ tableInput, visualizationInput, locale, headingLevel = 3, ...filter }: FigureProps): ReactElement => {
  const visualizationValidator = useMemo(
    () => zVisualizationType.safeParse(withValidFilterSettings(visualizationInput)),
    [visualizationInput]
  )

  if (!visualizationValidator.success) {
    console.error(visualizationValidator.error)
    return <div />
  }

  const visualization = visualizationValidator.data
  // Tiles describe the whole table: no frame, no filter (ADR-0058).
  if (visualization.type === 'tiles') return <TilesFigure table={tableInput} visualization={visualization} locale={locale} headingLevel={headingLevel} />

  return (
    <FigureComponent
      table={tableInput}
      visualization={visualization}
      locale={locale}
      headingLevel={headingLevel}
      {...filter}
    />
  )
}

/** A bad `interactive` or `display` falls back to its default with a logged error, instead of
 *  failing the whole figure: the validator reports it to the researcher (ADR-0048). */
function withValidFilterSettings (input: any): any {
  if (input == null || typeof input !== 'object') return input
  const { interactive, display, ...rest } = input
  const out: any = rest
  if (interactive !== undefined) {
    if (typeof interactive === 'boolean') out.interactive = interactive
    else console.error(`visualization ${JSON.stringify(input.title)}: interactive must be true or false`)
  }
  if (display !== undefined) {
    if ((VISUALIZATION_DISPLAYS as readonly unknown[]).includes(display)) out.display = display
    else console.error(`visualization ${JSON.stringify(input.title)}: unknown display ${JSON.stringify(display)}`)
  }
  return out
}

export interface ValidatedFigureProps extends FilterProps {
  table: Table
  visualization: Exclude<z.infer<typeof zVisualizationType>, TilesVisualization>
  locale: string
  headingLevel?: HeadingLevel
}

export const FigureComponent = ({
  table,
  visualization,
  locale,
  headingLevel = 3,
  filteredTable,
  selected,
  selectedValues,
  onAdd,
  onRemove
}: ValidatedFigureProps): ReactElement => {
  const interactive = visualization.interactive ?? true
  const display = visualization.display ?? DEFAULT_VISUALIZATION_DISPLAY
  // "filtered" draws only the rows that pass; "highlight" draws every row and marks those.
  const [visualizationData, status] = useVisualizationData(
    display === 'filtered' ? filteredTable : table,
    visualization,
    display === 'highlight' ? selected : undefined
  )
  const [longLoading, setLongLoading] = useState<boolean>(false)
  const [showStatus, setShowStatus] = useState<ShowStatus>('visible')
  const [resizeLoading, setResizeLoading] = useState<boolean>(false)

  // Reset longLoading as soon as status leaves 'loading', without a synchronous
  // setState in an effect body (which would cause an extra cascading render).
  // This is the React-documented "adjusting state when a prop changes" pattern:
  // detect the transition during render and update state immediately, instead
  // of doing it in a useEffect after commit.
  const [prevStatus, setPrevStatus] = useState(status)
  if (status !== prevStatus) {
    setPrevStatus(status)
    if (status !== 'loading') setLongLoading(false)
  }

  useEffect(() => {
    if (status !== 'loading') return
    const timer = setTimeout((): void => {
      setLongLoading(true)
    }, 1000)

    return () => clearTimeout(timer)
  }, [status])

  function toggleDouble (): void {
    setResizeLoading(true)
    if (showStatus === 'visible') {
      setShowStatus('double')
    } else {
      setShowStatus('visible')
    }
    setTimeout(() => {
      setResizeLoading(false)
    }, 150)
  }

  const canDouble = doubleTypes.includes(visualization.type)
  const texts = useMemo(() => prepareTexts(locale), [locale])
  const { errorMsg, noDataMsg, unplottedMsg, largerMsg, smallerMsg } = texts
  const unplottedCount = visualizationData != null && 'unplotted' in visualizationData ? visualizationData.unplotted : 0
  const title = resolveFlatText(visualization.title, locale)
  const help = useHelp({
    title,
    text: visualization.help != null ? resolveFlatText(visualization.help, locale) : defaultFigureHelp(visualization.type, locale),
    locale,
    // A figure keeps its height; long help scrolls inside it.
    fit: 'scroll'
  })

  // The figure's text alternative, from the data it draws (figure_summary.ts); with the
  // filtered row count while a filter is active.
  const summary = useMemo(() => {
    if (visualizationData == null) return ''
    const filter = selected !== undefined ? { shown: filteredTable.body.rows.length, total: table.body.rows.length } : undefined
    return figureSummary(visualizationData, title, locale, filter)
  }, [visualizationData, title, locale, selected, filteredTable, table])

  // A pick toggles: a value already picked is removed, a new one adds the rows behind it, found
  // in the whole table (ADR-0048). In display "highlight" the figure's picks widen the selection;
  // in "filtered" each pick is made within what the figure shows, so it narrows. `add` is this render's callback, so the rows it maps belong
  // to the table they were computed on even if a deletion lands meanwhile.
  function pick (value: string): void {
    if (selectedValues.includes(value)) {
      onRemove(value)
      return
    }
    const add = onAdd
    const dateFormat = visualizationData != null && 'dateFormat' in visualizationData ? visualizationData.dateFormat : undefined
    computeSelectionRows(table, visualization, { value, dateFormat })
      .then((rows) => add(title, value, valueLabel(visualizationData, value, locale), rows, display === 'filtered'))
      .catch((error) => console.error(error))
  }
  const onPick = interactive ? pick : undefined

  if (visualizationData == null && status === 'loading') {
    if (longLoading) return <Loader />
    return <div />
  }
  if (status === 'error') {
    return <div className='flex justify-center items-center text-error'>{errorMsg}</div>
  }

  let height = visualization.height ?? 250
  if (showStatus === 'double') height = height * 2

  return (
    // On a phone a figure is flat in the table's card: no side borders or rounding, and a single
    // line between figures (important: see table_container.tsx).
    <div className={`${OVERLAY_STACK} max-w overflow-hidden  bg-grey6 rounded-md border-[0.2rem] border-grey4 max-sm:rounded-none! max-sm:border-x-0! max-sm:border-b-0!`}>
      <div className={OVERLAY_CONTENT} inert={help.open}>
        <div className='flex justify-between'>
          <HelpTitle title={title} level={headingLevel} button={help.button} className='font-bold p-3' />
          <button
            type='button'
            onClick={toggleDouble}
            // A toggle: one name, its state in aria-pressed; the tooltip says what a click does.
            aria-label={largerMsg}
            aria-pressed={showStatus === 'double'}
            title={showStatus === 'double' ? smallerMsg : largerMsg}
            className={showStatus !== 'hidden' && canDouble ? 'p-3 text-primary cursor-pointer' : 'hidden'}
          >
            {showStatus === 'double' ? smallerIcon : largerIcon}
          </button>
        </div>
        {unplottedCount > 0 && (
          <div className='text-grey2 text-sm px-3'>{unplottedMsg.replace('{n}', unplottedCount.toLocaleString(locale))}</div>
        )}
        <div className='w-full overflow-auto'>
          <div className='flex flex-col '>
            {/* A calendar's cells are buttons, so it keeps them and gets its summary as text;
                a chart or word cloud is an image named by its summary. */}
            {visualization.type === 'calendar' && <p className='sr-only'>{summary}</p>}
            <div
              role={visualization.type === 'calendar' ? undefined : 'img'}
              aria-label={visualization.type === 'calendar' ? undefined : summary}
              className='grid relative z-50 w-full pr-1  min-w-[250px]'
              // A figure has a fixed height; a calendar at least that, more when its view needs it
              // (months stacked on a phone).
              style={{ gridTemplateRows: visualization.type === 'calendar' ? `minmax(${height}px, auto)` : String(height) + 'px' }}
            >
              <RenderVisualization
                visualizationData={visualizationData}
                fallbackMessage={noDataMsg}
                loading={resizeLoading}
                locale={locale}
                selectedValues={selectedValues}
                onPick={onPick}
                filterActive={selected !== undefined}
                selectionMsg={texts.selectionMsg}
                height={height}
              />
            </div>
          </div>
        </div>
        {/* A calendar's cells are buttons themselves: it needs no separate list. A figure that
            cannot be clicked still lists its data, read-only. */}
        {visualizationData != null && visualizationData.type !== 'calendar' && (
          <ValueList
            visualizationData={visualizationData}
            selectedValues={selectedValues}
            onPick={onPick}
            locale={locale}
            texts={texts}
          />
        )}
      </div>
      {help.panel}
    </div>
  )
}

export const RenderVisualization = memo(
  ({
    visualizationData,
    fallbackMessage,
    loading,
    locale,
    selectedValues,
    onPick,
    filterActive,
    selectionMsg,
    height
  }: {
    visualizationData: VisualizationData | undefined
    fallbackMessage: string
    loading: boolean
    locale: string
    selectedValues: string[]
    onPick?: (value: string) => void
    filterActive: boolean
    selectionMsg: string
    // The figure's height (px); a calendar fits its view to it.
    height: number
  }): ReactElement | null => {
    if (visualizationData == null) return null

    const fallback = <div className='m-auto font-bodybold text-4xl text-grey2 '>{fallbackMessage}</div>

    if (loading) return null

    if (['line', 'bar', 'area'].includes(visualizationData.type)) {
      const chartVisualizationData: ChartVisualizationData = visualizationData as ChartVisualizationData
      if (chartVisualizationData.data.length === 0) return fallback
      return (
        <RechartsGraph
          visualizationData={chartVisualizationData}
          locale={locale}
          selectedValues={selectedValues}
          onPick={onPick}
          selectionMsg={selectionMsg}
        />
      )
    }

    if (visualizationData.type === 'wordcloud') {
      const textVisualizationData: TextVisualizationData = visualizationData
      if (textVisualizationData.topTerms.length === 0) return fallback
      return <VisxWordcloud visualizationData={textVisualizationData} selectedValues={selectedValues} onPick={onPick} filterActive={filterActive} />
    }

    if (visualizationData.type === 'calendar') {
      if (visualizationData.hours.length === 0) return fallback
      return (
        <Calendar
          visualizationData={visualizationData}
          locale={locale}
          height={height}
          selectedValues={selectedValues}
          onPick={onPick}
          filterActive={filterActive}
        />
      )
    }

    return null
  }
)

interface PickableValue {
  value: string
  // How it reads: a chart's date in the participant's language (util.ts).
  label: string
  // What the figure shows for it: a bar's height, a word's weight.
  amount: number
}

function pickableValues (visualizationData: VisualizationData, locale: string): PickableValue[] {
  if (visualizationData.type === 'wordcloud') {
    return cloudWords(visualizationData).map((word) => ({ value: word.text, label: word.text, amount: word.count }))
  }
  if (visualizationData.type === 'calendar') return []
  const chart = visualizationData
  const firstKey = Object.keys(chart.yKeys)[0]
  const labelOf = chartXLabeler(chart, locale)
  return chart.data.map((d) => {
    const value = String(d[chart.xKey])
    return { value, label: labelOf(value), amount: Number(d[firstKey] ?? 0) }
  })
}

/** A picked value as its chip shows it: a calendar key "2021-03" reads "March 2021", a chart's
 *  date as on its axis. */
function valueLabel (visualizationData: VisualizationData | undefined, value: string, locale: string): string {
  if (visualizationData === undefined) return value
  if (visualizationData.type === 'calendar') return calendarLabel(value, locale)
  if (visualizationData.type === 'wordcloud') return value
  return chartXLabeler(visualizationData, locale)(value)
}

/**
 * The figure's values with their amounts: its data as text (WCAG 1.1.1), next to the summary
 * that names the figure. In an interactive figure each value is a toggle button, the keyboard
 * and screen-reader way to pick what a click in the figure picks (ADR-0048: "Choose from a
 * list"); in one that is not, the list is read-only ("Show the data"). Folded by default and
 * rendered only when open, so a long list costs nothing until someone asks for it.
 */
function ValueList ({
  visualizationData, selectedValues, onPick, locale, texts
}: {
  visualizationData: VisualizationData
  selectedValues: string[]
  onPick?: (value: string) => void
  locale: string
  texts: ReturnType<typeof prepareTexts>
}): ReactElement {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const values = useMemo(() => (open ? pickableValues(visualizationData, locale) : []), [open, visualizationData, locale])

  // Visually hidden until it has keyboard focus (or the list is open): mouse and touch users pick
  // in the figure itself, keyboard and screen-reader users reach the same picks here. It takes no
  // room while hidden, so every figure keeps its height.
  return (
    <div className={open ? 'px-3 pb-3' : ''}>
      <button
        type='button'
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className={`items-center gap-1 min-h-[24px] text-label font-label text-grey1 underline cursor-pointer hover:no-underline ${
          open ? 'flex' : 'sr-only focus:not-sr-only focus:flex focus:mx-3 focus:mb-3'
        }`}
      >
        {onPick != null
          ? (open ? texts.hideListMsg : texts.showListMsg)
          : (open ? texts.hideDataMsg : texts.showDataMsg)}
      </button>
      {open && (
        <ul id={listId} className='mt-2 flex flex-wrap gap-2 max-h-48 overflow-y-auto'>
          {values.map(({ value, label, amount }) => {
            const pressed = selectedValues.includes(value)
            if (onPick == null) {
              return (
                <li key={value} className='px-2 rounded border-2 border-grey4 bg-white text-label font-label text-grey1'>
                  {label} <span className='font-normal'>({amount.toLocaleString(locale)})</span>
                </li>
              )
            }
            return (
              <li key={value}>
                <button
                  type='button'
                  aria-pressed={pressed}
                  onClick={() => onPick(value)}
                  className={`min-h-[24px] px-2 rounded border-2 text-label font-label cursor-pointer ${
                    pressed ? 'border-tertiary bg-tertiary text-grey1' : 'border-grey3 bg-white text-grey1 hover:border-primary'
                  }`}
                >
                  {label} <span className='font-normal'>({amount.toLocaleString(locale)})</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// Inference gives this its precise key type ({ errorMsg, noDataMsg, unplottedMsg }: string)
// instead of widening to Record<string, string>, so a misspelt key (e.g. `unplotedMsg`) is a
// compile error at the call site rather than an `undefined.replace` crash at render time
// (ts-idiom T45).
function prepareTexts (locale: string) {
  const texts = {
    errorMsg: {
      en: 'Could not create visualization',
      nl: 'Kon visualisatie niet maken',
      de: 'Visualisierung konnte nicht erstellt werden',
      it: 'Impossibile creare la visualizzazione',
      es: 'No se ha podido crear la visualización'
    },
    noDataMsg: {
      en: 'No data',
      nl: 'Geen data',
      de: 'Keine Daten',
      it: 'Nessun dato',
      es: 'Sin datos'
    },
    larger: {
      en: 'Show larger',
      nl: 'Groter tonen',
      de: 'Größer anzeigen',
      it: 'Mostra più grande',
      es: 'Mostrar más grande'
    },
    smaller: {
      en: 'Show smaller',
      nl: 'Kleiner tonen',
      de: 'Kleiner anzeigen',
      it: 'Mostra più piccolo',
      es: 'Mostrar más pequeño'
    },
    showList: {
      en: 'Choose from a list',
      nl: 'Kies uit een lijst',
      de: 'Aus einer Liste wählen',
      it: 'Scegli da un elenco',
      es: 'Elegir de una lista'
    },
    showData: {
      en: 'Show the data',
      nl: 'Gegevens tonen',
      de: 'Daten anzeigen',
      it: 'Mostra i dati',
      es: 'Mostrar los datos'
    },
    hideData: {
      en: 'Hide the data',
      nl: 'Gegevens verbergen',
      de: 'Daten ausblenden',
      it: 'Nascondi i dati',
      es: 'Ocultar los datos'
    },
    hideList: {
      en: 'Hide the list',
      nl: 'Lijst verbergen',
      de: 'Liste ausblenden',
      it: 'Nascondi l\'elenco',
      es: 'Ocultar la lista'
    },
    selection: {
      en: 'filtered',
      nl: 'gefilterd',
      de: 'gefiltert',
      it: 'filtrato',
      es: 'filtrado'
    },
    unplotted: {
      en: '{n} rows could not be placed on the time axis',
      nl: '{n} rijen konden niet op de tijdas worden geplaatst',
      de: '{n} Zeilen konnten nicht auf der Zeitachse platziert werden',
      it: '{n} righe non è stato possibile collocare sull\'asse temporale',
      es: '{n} filas no se pudieron colocar en el eje temporal'
    }
  }

  return {
    errorMsg: resolveFlatText(texts.errorMsg, locale),
    noDataMsg: resolveFlatText(texts.noDataMsg, locale),
    unplottedMsg: resolveFlatText(texts.unplotted, locale),
    largerMsg: resolveFlatText(texts.larger, locale),
    smallerMsg: resolveFlatText(texts.smaller, locale),
    showListMsg: resolveFlatText(texts.showList, locale),
    hideListMsg: resolveFlatText(texts.hideList, locale),
    showDataMsg: resolveFlatText(texts.showData, locale),
    hideDataMsg: resolveFlatText(texts.hideData, locale),
    selectionMsg: resolveFlatText(texts.selection, locale)
  }
}
