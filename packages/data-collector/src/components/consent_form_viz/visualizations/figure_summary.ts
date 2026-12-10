import TextBundle from '@eyra/feldspar'
import { resolveAll, resolveFlatText } from '../../../locale/text'
import { VisualizationData } from './types'
import { cloudWords } from './figures/cloud_words'
import { calendarKey, calendarLabel } from './visualizationDataFunctions/util'
import { chartValueFormatter, chartXLabeler } from './visualizationDataFunctions/util'

/** How many of the table's rows the filters leave, while any filter is active. */
export interface FilterCount {
  shown: number
  total: number
}

/**
 * A figure's text alternative, generated from the data it draws (WCAG 1.1.1): what kind of
 * figure it is, its title, and the gist a sighted participant takes from it — a chart's range
 * and its highest and lowest values, a word cloud's top words, a calendar's span and busiest
 * month — plus how many rows match while a filter is active. The exact values are in the
 * figure's value list ("Choose from a list"); what the figure is for is in its help.
 */
export function figureSummary (data: VisualizationData, title: string, locale: string, filter?: FilterCount): string {
  const t = resolveAll(texts, locale)
  const n = (value: number): string => value.toLocaleString(locale, { maximumFractionDigits: 2 })
  const parts: string[] = []

  if (data.type === 'wordcloud') {
    const words = cloudWords(data)
    parts.push(`${t.wordcloud}, ${title}.`)
    if (words.length > 0) {
      parts.push(t.words.replace('{words}', words.slice(0, 5).map((w) => w.text).join(', ')) + '.')
    }
  } else if (data.type === 'calendar') {
    parts.push(`${t.calendar}, ${title}.`)
    if (data.hours.length > 0) {
      const total = data.counts.reduce((sum, c) => sum + c, 0)
      const first = calendarLabel(calendarKey(data.hours[0], 'day'), locale)
      const last = calendarLabel(calendarKey(data.hours[data.hours.length - 1], 'day'), locale)
      parts.push(t.span.replace('{n}', n(total)).replace('{first}', first).replace('{last}', last) + '.')
      // The busiest month, which a calendar's darkest cells show.
      const months = new Map<string, number>()
      for (let i = 0; i < data.hours.length; i++) {
        const key = calendarKey(data.hours[i], 'month')
        months.set(key, (months.get(key) ?? 0) + data.counts[i])
      }
      const [busiest, count] = Array.from(months).reduce((best, entry) => (entry[1] > best[1] ? entry : best))
      parts.push(t.busiest.replace('{x}', calendarLabel(busiest, locale)).replace('{v}', n(count)) + '.')
    }
  } else {
    parts.push(`${t[data.type]}, ${title}.`)
    const points = data.data
    if (points.length > 0) {
      const labelOf = chartXLabeler(data, locale)
      const x = (i: number): string => labelOf(String(points[i][data.xKey]))
      parts.push(t.range.replace('{n}', n(points.length)).replace('{first}', x(0)).replace('{last}', x(points.length - 1)) + '.')
      const series = Object.values(data.yKeys)
      for (const yKey of series) {
        let hi = 0
        let lo = 0
        const value = (i: number): number => Number(points[i][yKey.id] ?? 0)
        for (let i = 1; i < points.length; i++) {
          if (value(i) > value(hi)) hi = i
          if (value(i) < value(lo)) lo = i
        }
        const v = chartValueFormatter(yKey.tickerFormat, locale)
        const extremes = t.extremes
          .replace('{hx}', x(hi)).replace('{hv}', v(value(hi)))
          .replace('{lx}', x(lo)).replace('{lv}', v(value(lo)))
        // Name the series only when there is more than one.
        parts.push((series.length > 1 ? `${resolveFlatText(yKey.label, locale)}: ` : '') + extremes + '.')
      }
    }
  }

  if (filter !== undefined) {
    parts.push(t.filtered.replace('{s}', n(filter.shown)).replace('{t}', n(filter.total)) + '.')
  }
  return parts.join(' ')
}

// de/it/es are provisional machine translations, like the rest of those locales.
const texts = {
  bar: new TextBundle().add('en', 'Bar chart').add('nl', 'Staafdiagram').add('de', 'Balkendiagramm').add('it', 'Grafico a barre').add('es', 'Gráfico de barras'),
  line: new TextBundle().add('en', 'Line chart').add('nl', 'Lijndiagram').add('de', 'Liniendiagramm').add('it', 'Grafico a linee').add('es', 'Gráfico de líneas'),
  area: new TextBundle().add('en', 'Area chart').add('nl', 'Vlakdiagram').add('de', 'Flächendiagramm').add('it', 'Grafico ad area').add('es', 'Gráfico de áreas'),
  wordcloud: new TextBundle().add('en', 'Word cloud').add('nl', 'Woordwolk').add('de', 'Wortwolke').add('it', 'Nuvola di parole').add('es', 'Nube de palabras'),
  calendar: new TextBundle().add('en', 'Calendar').add('nl', 'Kalender').add('de', 'Kalender').add('it', 'Calendario').add('es', 'Calendario'),
  range: new TextBundle()
    .add('en', '{n} values, from {first} to {last}')
    .add('nl', '{n} waarden, van {first} tot {last}')
    .add('de', '{n} Werte, von {first} bis {last}')
    .add('it', '{n} valori, da {first} a {last}')
    .add('es', '{n} valores, de {first} a {last}'),
  extremes: new TextBundle()
    .add('en', 'Highest {hx} ({hv}), lowest {lx} ({lv})')
    .add('nl', 'Hoogste {hx} ({hv}), laagste {lx} ({lv})')
    .add('de', 'Höchster Wert {hx} ({hv}), niedrigster {lx} ({lv})')
    .add('it', 'Valore più alto {hx} ({hv}), più basso {lx} ({lv})')
    .add('es', 'Valor más alto {hx} ({hv}), más bajo {lx} ({lv})'),
  words: new TextBundle()
    .add('en', 'The most used words: {words}')
    .add('nl', 'De meest gebruikte woorden: {words}')
    .add('de', 'Die häufigsten Wörter: {words}')
    .add('it', 'Le parole più usate: {words}')
    .add('es', 'Las palabras más usadas: {words}'),
  span: new TextBundle()
    .add('en', '{n} rows from {first} to {last}')
    .add('nl', '{n} rijen van {first} tot {last}')
    .add('de', '{n} Zeilen vom {first} bis {last}')
    .add('it', '{n} righe dal {first} al {last}')
    .add('es', '{n} filas del {first} al {last}'),
  busiest: new TextBundle()
    .add('en', 'Busiest month {x} ({v})')
    .add('nl', 'Drukste maand {x} ({v})')
    .add('de', 'Aktivster Monat {x} ({v})')
    .add('it', 'Mese più attivo {x} ({v})')
    .add('es', 'Mes con más actividad {x} ({v})'),
  filtered: new TextBundle()
    .add('en', '{s} of {t} rows match the filters')
    .add('nl', '{s} van {t} rijen voldoen aan de filters')
    .add('de', '{s} von {t} Zeilen entsprechen den Filtern')
    .add('it', '{s} di {t} righe corrispondono ai filtri')
    .add('es', '{s} de {t} filas coinciden con los filtros')
}
