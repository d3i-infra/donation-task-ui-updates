import { ReactElement, useEffect, useLayoutEffect, useMemo, useRef } from "react"
import cloud from "d3-cloud"
import { cloudWords } from "./cloud_words"
import { TextVisualizationData } from "../types"
import { ACCENTS } from "./palette"

type Word = { text: string; value: number }

// d3-cloud mutates each word in place, adding x/y/rotate once layout
// completes — they don't exist on the objects passed into .words().
type LayoutWord = { text: string; size: number; x?: number; y?: number; rotate?: number }
type LayoutCloud = ReturnType<typeof cloud<LayoutWord>>

interface Props {
  visualizationData: TextVisualizationData
  nWords?: number
  // The words picked in this cloud (chips), drawn underlined.
  selectedValues?: string[]
  // Set for an interactive cloud: a click on a word picks it.
  onPick?: (word: string) => void
  // True while any filter narrows the table (a pick here or elsewhere, or the search).
  filterActive?: boolean
}

// Without a filter the words take the tiles' accents in turn (palette.ts), each 4.5:1 or more.
const COLORS = ACCENTS

// While a filter is active the cloud has at most three colours, from the app's palette
// (tailwind.config.js): picked here (tertiary yellow, like the filter chips; also underlined, so
// a pick never rests on colour alone), in the filtered rows (primary), and in none of them
// (grey3: display "highlight" only; a "filtered" cloud draws only words from the filtered rows).
const PICKED_COLOR = "#FFCF60"
const IN_SELECTION_COLOR = "#3560D2"
const OUT_OF_SELECTION_COLOR = "#CCCCCC"
const FONT_FAMILY = "Finador-Bold"
const FONT_SIZES: [number, number] = [20, 50]

function Wordcloud({ visualizationData, nWords = 100, selectedValues = [], onPick, filterActive = false }: Props): ReactElement | null {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const shown = useMemo(() => cloudWords(visualizationData, nWords), [visualizationData, nWords])
  // The layout depends only on the words and their weights. In display "highlight" every filter
  // change brings new data with the same words, so key the layout on the words themselves:
  // re-running it would cost time and could move words while the participant filters.
  const wordsKey = shown.map(w => `${w.text}\u0000${w.importance}`).join('\u0001')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on wordsKey on purpose (above)
  const words: Word[] = useMemo(() => shown.map(w => ({ text: w.text, value: w.importance })), [wordsKey])

  // Read through refs by the click handlers and the styling, so neither a new pick nor a new
  // filter re-runs the layout.
  const onPickRef = useRef(onPick)
  const styleRef = useRef<() => void>(() => {})
  // Before the layout effect below, so a word drawn after a new render already sees them.
  useLayoutEffect(() => {
    onPickRef.current = onPick
    styleRef.current = () => {
    const svg = svgRef.current
    if (svg == null) return
    const picked = new Set(selectedValues)
    const counts = new Map(shown.map(w => [w.text, w.selectedCount]))
    svg.querySelectorAll<SVGTextElement>("text[data-word]").forEach(t => {
      const word = t.dataset.word ?? ""
      const isPicked = filterActive && picked.has(word)
      t.style.textDecoration = isPicked ? "underline" : ""
      // Without a filter every word keeps the colour it was drawn with.
      t.style.fill = !filterActive
        ? ""
        : picked.has(word)
          ? PICKED_COLOR
          : visualizationData.highlighted === true && counts.get(word) === 0
            ? OUT_OF_SELECTION_COLOR
            : IN_SELECTION_COLOR
    })
    }
    styleRef.current()
  })

  useEffect(() => {
    if (!containerRef.current || !svgRef.current || words.length === 0) return

    const container = containerRef.current
    const parent = container.parentElement || container
    const svg = svgRef.current

    let activeLayout: LayoutCloud | undefined
    let raf = 0
    let curW = 0
    let curH = 0

    const values = words.map(d => d.value)
    const minValue = Math.min(...values)
    const maxValue = Math.max(...values)
    const span = maxValue - minValue || 1
    const scaleSize = (v: number) =>
      FONT_SIZES[0] + Math.sqrt((v - minValue) / span) * (FONT_SIZES[1] - FONT_SIZES[0])

    const stopLayout = () => {
      const l = activeLayout as any
      if (l?.stop) l.stop()
      activeLayout = undefined
    }

    const draw = (placed: LayoutWord[]) => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g")
      g.setAttribute("transform", `translate(${curW / 2},${curH / 2})`)
      placed.forEach((word, idx) => {
        const t = document.createElementNS("http://www.w3.org/2000/svg", "text")
        t.setAttribute("font-size", `${word.size}`)
        t.setAttribute("font-family", FONT_FAMILY)
        t.setAttribute("font-weight", "bold")
        t.setAttribute("fill", COLORS[idx % COLORS.length])
        t.setAttribute("text-anchor", "middle")
        t.setAttribute("transform", `translate(${word.x},${word.y})`)
        t.textContent = word.text
        t.dataset.word = word.text
        if (onPickRef.current != null) {
          t.style.cursor = "pointer"
          t.addEventListener("click", () => onPickRef.current?.(word.text))
        }
        g.appendChild(t)
      })
      svg.appendChild(g)
      styleRef.current()
    }

    const render = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return
      curW = w
      curH = h

      svg.innerHTML = ""
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`)
      svg.setAttribute("preserveAspectRatio", "xMidYMid meet")

      stopLayout()

      const layout = cloud<LayoutWord>()
        .size([w, h])
        .words(words.map(d => ({ text: d.text, size: scaleSize(d.value) })))
        .padding(4)
        .rotate(() => 0)
        .font(FONT_FAMILY)
        .fontWeight("bold")
        .fontSize(d => d.size)
        .random(() => 0.5)
        .spiral("rectangular")
        .timeInterval(10)
        .on("end", draw)

      activeLayout = layout
      layout.start()
    }

    const ro = new ResizeObserver(entries => {
      const cr = entries[0]?.contentRect
      const w = Math.round(cr.width)
      const h = Math.max(240, Math.round(cr.height) || Math.round(w * 0.6))

      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        stopLayout()
        render(w, h)
      })
    })

    ro.observe(parent)

    // initial pass
    const initW = parent.clientWidth
    const initH = Math.max(240, parent.clientHeight || Math.round(initW * 0.6))
    render(initW, initH)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      stopLayout()
    }
  }, [words])

  if (words.length === 0) return null

  return (
    <div ref={containerRef} style={{ width: "100%", height: "100%", minHeight: 240 }} >
      <svg ref={svgRef} style={{ width: "100%", height: "100%" }} />
    </div>
  )
}

export default Wordcloud

