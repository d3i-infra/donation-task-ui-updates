import { z } from "zod"

// In order to work towards making visualizations a plugin, we postpone type checking
// until the visualization is actually used. We use zod to define every type, so that
// we can parse the visualizations argument in PropsUIPromptConsentFormTable.

// Matching types from Feldspar
// We can either import these from Feldspare, or keep visualization plugin separate b
// duplicating the types here. Currently opting for duplication to avoid complexity
// (and if input format changes, the plugin would break regardless)

// Permissive by design: any locale key is accepted here. Strictness belongs at
// the researcher-facing gates (where a bad config should be reported), not at
// the participant's render path — here the runtime defense is the resolver
// sentinel from src/locale/text.ts, which returns '?text?' instead of throwing.
export const zTranslatable = z.record(z.string(), z.string())
export type Translatable = z.infer<typeof zTranslatable>

export const zLabel = z.union([zTranslatable, z.string()])
export type Label = z.infer<typeof zLabel>

// Table type, but only taking what we need.
// body.rows is validated in place via z.custom and passed through BY REFERENCE:
// zod's normal array/object schemas reconstruct (deep-clone) their output, which
// for a 65k-row table retained one full copy per figure for the page lifetime
// (issue #122). The custom predicate keeps zod as the validation gate with zero
// row allocations. Trade-off: a validation failure yields one custom issue, not
// zod's per-path nested errors.
// zTableRow is the shape's source of truth; isRowArray is its zero-allocation
// implementation (conformance-tested).
export const zTableRow = z.object({ id: z.string(), cells: z.array(z.string()) })
export type TableRow = z.infer<typeof zTableRow>

export function isRowArray (rows: unknown): rows is TableRow[] {
  return (
    Array.isArray(rows) &&
    rows.every(
      (row) =>
        row != null &&
        typeof (row as TableRow).id === 'string' &&
        Array.isArray((row as TableRow).cells) &&
        (row as TableRow).cells.every((cell) => typeof cell === 'string')
    )
  )
}

// Encodings the front end's interpretTimestamp knows (ADR-0043). Keep in step with
// DATE_ENCODINGS in packages/python/port/helpers/port_config_validator.py.
export const zDateEncoding = z.enum(['epoch-seconds', 'epoch-micros', 'iso-8601', 'tiktok', 'takeout-html', 'meta-html'])
export type DateEncoding = z.infer<typeof zDateEncoding>

// A non-empty encoding list is an invariant of DateColumnSpec, not a fact `interpretTimestamp`
// re-derives on every cell: the `.transform` normalises a single encoding into a one-element
// array once, at the schema boundary (one parse per table — ADR-0035), so the inferred type is
// honest and callers never construct a spec value by hand (final review; ts-idiom T9/T49). The
// output type is a non-empty tuple (`readonly [DateEncoding, ...DateEncoding[]]`), not just
// `readonly DateEncoding[]`, so `{ encoding: [] }` is a type error, not merely a schema
// rejection the type system stays silent about (ts-fix2-review: T9/T36).
export const zDateColumnSpec = z.object({
  encoding: z.union([zDateEncoding, z.array(zDateEncoding).nonempty()])
    .transform((encoding): readonly [DateEncoding, ...DateEncoding[]] =>
      Object.freeze(Array.isArray(encoding) ? encoding : [encoding])),
  utcOffsetMinutes: z.number().int().optional()
})
export type DateColumnSpec = z.infer<typeof zDateColumnSpec>

export const zTable = z.object({
  id: z.string(),
  head: z.object({ cells: z.array(z.string()) }),
  body: z.object({ rows: z.custom<TableRow[]>(isRowArray, { message: 'body.rows must be an array of { id: string, cells: string[] }' }) }),
  dateColumns: z.record(zDateColumnSpec).optional(),
  dateLocale: z.string().optional(),
  displayTimezone: z.string().optional(),
})
export type Table = z.infer<typeof zTable>

// Visualization Types

// What a figure shows while filters are active (ADR-0048): all data with the filtered part
// highlighted, or only the filtered rows. Keep in step with VISUALIZATION_DISPLAYS in
// packages/python/port/helpers/port_config_validator.py
// (test_visualization_displays_match_typescript.py pins the two lists together).
export const VISUALIZATION_DISPLAYS = ['highlight', 'filtered'] as const
export const zVisualizationDisplay = z.enum(VISUALIZATION_DISPLAYS)
export type VisualizationDisplay = z.infer<typeof zVisualizationDisplay>
export const DEFAULT_VISUALIZATION_DISPLAY: VisualizationDisplay = 'highlight'

export const zVisualizationProps = z.object({
  title: zTranslatable,
  height: z.number().optional(),
  // Replaces the default help for this visualization type (help_texts.ts).
  help: zTranslatable.optional(),
  // Whether a click on the figure adds a filter chip (ADR-0048).
  interactive: z.boolean().optional(),
  display: zVisualizationDisplay.optional(),
})
export type VisualizationProps = z.infer<typeof zVisualizationProps>

export const zAggregationFunction = z.enum(["count", "mean", "sum", "count_pct", "pct"])
export type AggregationFunction = z.infer<typeof zAggregationFunction>

export const zDateFormat = z.enum([
  "auto",
  "year",
  "quarter",
  "month",
  "day",
  "hour",
  "month_cycle",
  "weekday_cycle",
  "hour_cycle",
])
export type DateFormat = z.infer<typeof zDateFormat>

export const zChartVisualizationType = z.enum(["line", "bar", "area"])
export type ChartVisualizationType = z.infer<typeof zChartVisualizationType>

export const zTextVisualizationType = z.enum(["wordcloud"])
export type TextVisualizationType = z.infer<typeof zTextVisualizationType>

export const zCalendarVisualizationType = z.enum(["calendar"])
export type CalendarVisualizationType = z.infer<typeof zCalendarVisualizationType>

// Chart Visualizations

// External types (need schema)
export const zAxis = z.object({
  label: zLabel.optional(),
  column: z.string(),
})
export type Axis = z.infer<typeof zAxis>

export const zAggregationGroup = z.object({
  label: zLabel.optional(),
  column: z.string(),
  dateFormat: zDateFormat.optional(),
  range: z.array(z.number()).optional(),
  levels: z.array(z.string()).optional(),
})
export type AggregationGroup = z.infer<typeof zAggregationGroup>

export const zAggregationValue = z.object({
  label: zLabel.optional(),
  column: z.string().optional().default(".COUNT"),
  aggregate: zAggregationFunction.optional(),
  group_by: z.string().optional(),
  z: z.string().optional(),
  zAggregate: zAggregationFunction.optional(),
  addZeroes: z.boolean().optional(),
})
export type AggregationValue = z.infer<typeof zAggregationValue>

export const zChartVisualization = zVisualizationProps.extend({
  type: zChartVisualizationType,
  group: zAggregationGroup,
  values: z.array(zAggregationValue),
})
export type ChartVisualization = z.infer<typeof zChartVisualization>

// Internal types
export type TickerFormat = "percent" | "default"
export type XType = "string" | "date"

export interface AxisSettings {
  id: string
  label: Translatable | string
  tickerFormat: TickerFormat
}

export interface ChartVisualizationData {
  type: ChartVisualizationType
  data: Array<Record<string, any>>
  xKey: string
  xLabel: string | Translatable | undefined
  yKeys: Record<string, AxisSettings>
  unplotted: number
  // The date granularity the x axis uses, with `auto` resolved. A chip's rows and the
  // highlighted part are computed with it, so they fall in the buckets shown (ADR-0048).
  dateFormat?: DateFormat
  // True when each data point also carries `<yKey>__selected`: the same aggregate over the
  // filtered rows only (display: "highlight").
  highlighted?: boolean
}

// The suffix of the highlighted value next to each y key in ChartVisualizationData.data.
export const SELECTED_SUFFIX = '__selected'

// Text Visualizations

// External types (need schema)

export const zTextVisualization = zVisualizationProps.extend({
  type: zTextVisualizationType,
  textColumn: z.string(),
  valueColumn: z.string().optional(),
  tokenize: z.boolean().optional(),
  extract: z.enum(["url_domain"]).optional(),
})
export type TextVisualization = z.infer<typeof zTextVisualization>

// Internal types

export interface ScoredTerm {
  text: string
  value: number
  importance: number
  // The term's value over the filtered rows only (display: "highlight").
  selectedValue?: number
}

export interface TextVisualizationData {
  type: TextVisualizationType
  topTerms: ScoredTerm[]
  highlighted?: boolean
}

// Calendar Visualizations

// External types (need schema)

// Counts per month, day or hour of a declared date column (ADR-0043), from many years down to
// hours. Its cells are picks like any other figure's values (ADR-0048).
export const zCalendarVisualization = zVisualizationProps.extend({
  type: zCalendarVisualizationType,
  dateColumn: z.string(),
})
export type CalendarVisualization = z.infer<typeof zCalendarVisualization>

// Internal types

// One entry per hour that holds rows, in time order. `hours` are wall-clock milliseconds in the
// display zone, read as UTC (as formatDate reads them); a day or month is the sum of its hours.
// Typed arrays: at most one entry per row, a few bytes each, and cheap to send from the worker.
export interface CalendarVisualizationData {
  type: CalendarVisualizationType
  hours: Float64Array
  counts: Uint32Array
  // display "highlight": the count among the filtered rows, per hour.
  selected?: Uint32Array
  highlighted?: boolean
  // Rows whose date could not be read.
  unplotted: number
}

// Tiles

// A row of tiles, each one statistic of the whole table in large type (ADR-0058). A statistic is
// defined by the type of the column it reads, never by platform; which column types each one
// accepts is checked by the config validator (TILE_STATISTICS in port_config_validator.py, whose
// names test_tiles_config.py pins to this list). Tiles follow deletions, not
// the search or the figures' chips: they describe what will be donated.
export const TILE_STATISTICS = [
  'rows', 'distinct', 'per_value', 'most_common', 'share', 'share_true', 'share_nonempty',
  'earliest', 'latest', 'top_word', 'number',
] as const

// The tiles' colours, by name; a tile without one takes them in order (tiles.tsx).
export const TILE_COLORS = ['blue', 'orange', 'green', 'purple', 'teal', 'pink', 'yellow', 'coral', 'slate'] as const
export type TileColor = typeof TILE_COLORS[number]

// The rows a tile counts: those whose cell in `column` is one of `is`.
export const zTileCondition = z.object({
  column: z.string(),
  is: z.union([z.string(), z.array(z.string()).nonempty()]),
})
export type TileCondition = z.infer<typeof zTileCondition>

// A summary over values, rows per value or numbers.
const zMeasure = z.enum(['median', 'mean', 'max', 'min'])
// The calendar unit a date is shown at; the cycles group by hour of the day, weekday or month.
export const zTileDateFormat = z.enum(['year', 'month', 'day', 'hour_cycle', 'weekday_cycle', 'month_cycle'])
export type TileDateFormat = z.infer<typeof zTileDateFormat>
// What a "most common" statistic gives: the value itself, how many rows have it, or their share.
const zTopOutput = z.enum(['value', 'count', 'share'])

export const zTileStatistic = z.discriminatedUnion('statistic', [
  // The number of rows.
  z.object({ statistic: z.literal('rows') }),
  // The number of distinct values (an identifier, a category).
  z.object({ statistic: z.literal('distinct'), column: z.string() }),
  // How many rows a value has, summarised over the values (messages per conversation).
  z.object({ statistic: z.literal('per_value'), column: z.string(), measure: zMeasure }),
  // The value most rows have; a date grouped at `dateFormat` (the busiest hour).
  z.object({ statistic: z.literal('most_common'), column: z.string(), dateFormat: zTileDateFormat.optional(), output: zTopOutput.optional() }),
  // The share of rows whose value is one of `is`.
  z.object({ statistic: z.literal('share'), column: z.string(), is: z.union([z.string(), z.array(z.string()).nonempty()]) }),
  // The share of rows that are true.
  z.object({ statistic: z.literal('share_true'), column: z.string() }),
  // The share of rows whose list holds something.
  z.object({ statistic: z.literal('share_nonempty'), column: z.string() }),
  // The first or last date, shown at `dateFormat` (default: day).
  z.object({ statistic: z.literal('earliest'), column: z.string(), dateFormat: z.enum(['year', 'month', 'day']).optional() }),
  z.object({ statistic: z.literal('latest'), column: z.string(), dateFormat: z.enum(['year', 'month', 'day']).optional() }),
  // The word most rows hold (the word cloud's words, without its stopwords), or in how many rows.
  z.object({ statistic: z.literal('top_word'), column: z.string(), output: z.enum(['value', 'count']).optional() }),
  // A sum or summary of a number column.
  z.object({ statistic: z.literal('number'), column: z.string(), measure: z.union([zMeasure, z.literal('sum')]) }),
])
export type TileStatistic = z.infer<typeof zTileStatistic>

export const zTile = z.object({
  title: zTranslatable,
  help: zTranslatable.optional(),
  // A Lucide icon by name (lucide.dev/icons), as "message-circle".
  icon: z.string().optional(),
  color: z.enum(TILE_COLORS).optional(),
  where: zTileCondition.optional(),
  // Named statistics, each one value, filled into `value` and `detail` by name: "{n}".
  stats: z.record(z.string().regex(/^\w+$/), zTileStatistic).refine((stats) => Object.keys(stats).length > 0, 'a tile needs a statistic'),
  // The large text; by default the first statistic.
  value: zTranslatable.optional(),
  // The line under it.
  detail: zTranslatable.optional(),
})
export type Tile = z.infer<typeof zTile>

export const zTilesVisualization = zVisualizationProps.extend({
  type: z.literal('tiles'),
  tiles: z.array(zTile).nonempty(),
})
export type TilesVisualization = z.infer<typeof zTilesVisualization>

// Internal types

// One statistic's value, formatted for the participant's language when shown (tiles.tsx).
// `date` is wall-clock milliseconds read as UTC (as formatDate reads them), at `format`.
export type TileValue =
  | { kind: 'number', value: number }
  | { kind: 'percent', value: number }
  | { kind: 'text', value: string }
  | { kind: 'date', value: number, format: TileDateFormat }
  | { kind: 'none' }

export interface TilesVisualizationData {
  type: 'tiles'
  // Per tile, its statistics' values by name.
  tiles: Array<Record<string, TileValue>>
}

// Visualization Type union

export type VisualizationData = ChartVisualizationData | TextVisualizationData | CalendarVisualizationData

export const zVisualizationType = z.union([zChartVisualization, zTextVisualization, zCalendarVisualization, zTilesVisualization])
export type VisualizationType = z.infer<typeof zVisualizationType>
