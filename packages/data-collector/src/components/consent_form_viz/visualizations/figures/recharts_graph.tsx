import { ReactElement, useMemo } from 'react'
import { resolveFlatText } from '../../../../locale/text'
import { REDUCED_MOTION_QUERY, useMediaQuery } from '../../use_media_query'
import { AxisSettings, TickerFormat, ChartVisualizationData, SELECTED_SUFFIX } from '../types'
import { chartValueFormatter, chartXLabeler } from '../visualizationDataFunctions/util'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  AreaChart,
  Area,
  Label,
  Cell,
  ReferenceLine,
  ReferenceDot
} from 'recharts'

interface Props {
  visualizationData: ChartVisualizationData
  locale: string
  // The x values picked in this chart (chips).
  selectedValues?: string[]
  // Set for an interactive chart: a click on an x value picks it (ADR-0048).
  onPick?: (value: string) => void
  // Names the highlighted series in the tooltip: "<series> (<selectionMsg>)".
  selectionMsg?: string
}

// The whole data, drawn faint behind the highlighted part (display: "highlight").
const BACKGROUND_OPACITY = 0.3
// Yellow (tertiary), like picked words, calendar cells and the filter pills: the part of the data
// that matches the filters (display "highlight", drawn over the faint whole) and, in a chart that
// shows only filtered rows, a picked bar or point.
const PICKED_COLOR = '#FFCF60'

const margin = { top: 5, right: 5, left: 5, bottom: 15 }

export default function RechartsGraph ({ visualizationData, locale, selectedValues = [], onPick, selectionMsg = '' }: Props): ReactElement | null {
  // Recharts animates in JavaScript, which the stylesheet's reduced-motion rule does not reach.
  const animate = !useMediaQuery(REDUCED_MOTION_QUERY)
  const xLabel = resolveFlatText(visualizationData.xLabel ?? visualizationData.xKey, locale)
  const tickFormatter = useMemo(() => getTickFormatter(Object.values(visualizationData.yKeys), locale), [visualizationData, locale])
  // A date axis in the participant's language (util.ts); the values stay the keys.
  const xLabelOf = useMemo(() => chartXLabeler(visualizationData, locale), [visualizationData, locale])
  const highlighted = visualizationData.highlighted === true
  // As wide as the longest tick label needs (about 7px a character at 12px, plus the tick),
  // instead of recharts' fixed 60px: on a phone that width goes to the plot.
  const yAxisWidth = useMemo(() => {
    let max = 0
    for (const d of visualizationData.data) {
      for (const key of Object.keys(visualizationData.yKeys)) max = Math.max(max, Math.abs(Number(d[key] ?? 0)))
    }
    const label = tickFormatter(Math.ceil(max))
    return Math.max(28, 14 + 7 * String(label).length)
  }, [visualizationData, tickFormatter])
  const picked = new Set(selectedValues)

  // A click anywhere over an x value picks it: recharts reports the value under the pointer.
  const chartProps = {
    data: visualizationData.data,
    margin,
    onClick: onPick == null
      ? undefined
      : (state: { activeLabel?: string | number } | null) => {
          if (state?.activeLabel != null) onPick(String(state.activeLabel))
        },
    style: onPick == null ? undefined : { cursor: 'pointer' }
  }

  // The highlighted part of each series: the same aggregate over the filtered rows only.
  function selectedName (yKey: AxisSettings): string {
    return `${getYLabel(yKey)} (${selectionMsg})`
  }

  // A picked x value on a line or area chart: a yellow rule through it and a yellow dot on each
  // line, at the value it shows (the highlighted one while a filter is active).
  function pickedLines (): ReactElement[] {
    return selectedValues.flatMap((value) => {
      const d = visualizationData.data.find((row) => String(row[visualizationData.xKey]) === value)
      return [
        <ReferenceLine key={`picked ${value}`} x={value} yAxisId='left' stroke={PICKED_COLOR} strokeWidth={3} />,
        ...(d === undefined
          ? []
          : Object.values(visualizationData.yKeys).map((yKey) => (
            <ReferenceDot
              key={`picked ${value} ${yKey.id}`}
              x={value}
              y={Number(d[highlighted ? yKey.id + SELECTED_SUFFIX : yKey.id] ?? 0)}
              yAxisId='left'
              r={6}
              fill={PICKED_COLOR}
              stroke='none'
            />
          )))
      ]
    })
  }

  // A bar's colour: yellow when its x value is picked, else its series colour.
  function barCells (color: string): ReactElement[] {
    return visualizationData.data.map((d) => {
      const isPicked = picked.has(String(d[visualizationData.xKey]))
      return <Cell key={String(d[visualizationData.xKey])} fill={isPicked ? PICKED_COLOR : color} />
    })
  }

  function tooltip (): ReactElement {
    return (
      <Tooltip
        allowEscapeViewBox={{ x: false, y: false }}
        labelStyle={{ marginBottom: '0.5rem' }}
        // Dark text for every value: a filtered part's own colour is yellow, unreadable on white.
        itemStyle={{ color: '#222222' }}
        formatter={tickFormatter}
        labelFormatter={(value: string) => `${xLabel}: ${xLabelOf(String(value))}`}
        contentStyle={{
          fontSize: '0.8rem',
          lineHeight: '0.8rem',
          background: '#fff8',
          backdropFilter: 'blur(3px)'
        }}
      />
    )
  }

  function Xaxis (minTickGap: number): ReactElement | null {
    const hasVisualizationData = Boolean(visualizationData)
    if (!hasVisualizationData) return null

    return (
      <XAxis dataKey={visualizationData.xKey} minTickGap={minTickGap} fontSize={12} tickFormatter={(value: string | number) => xLabelOf(String(value))}>
        <Label className=' font-bold text-sm' value={xLabel} offset={-6} position='insideBottom' />
      </XAxis>
    )
  }

  function Yaxis (): ReactElement | null {
    return (
      <YAxis yAxisId='left' tickFormatter={tickFormatter} fontSize={12} width={yAxisWidth} />
    )
  }

  // Spelled out, one entry per series: recharts would also list each highlighted series,
  // whatever its legendType. A 'plainline' icon reads its dash from the entry's `payload`, so
  // every entry carries one (without it, rendering the legend throws).
  function legend (): ReactElement {
    return (
      <Legend
        margin={{ left: 10 }}
        align='right'
        verticalAlign='top'
        iconType='plainline'
        wrapperStyle={{ fontSize: '0.8rem' }}
        payload={Object.values(visualizationData.yKeys).map((yKey, i) => {
          const { color, dash } = getLineStyle(i)
          return {
            id: yKey.id,
            value: getYLabel(yKey),
            type: 'plainline' as const,
            color,
            payload: { strokeDasharray: visualizationData.type === 'line' ? dash : '' }
          }
        })}
      />
    )
  }

  let chart: ReactElement | null = null

  function getYLabel (yKey: AxisSettings): string {
    return resolveFlatText(yKey.label ?? yKey.id, locale)
  }

  const yKeys = Object.values(visualizationData.yKeys)

  if (visualizationData.type === 'line') {
    chart = (
      <LineChart {...chartProps}>
        {Xaxis(20)}
        {Yaxis()}
        {tooltip()}
        {legend()}
        {yKeys.map((yKey: AxisSettings, i: number) => {
          const { color, dash } = getLineStyle(i)
          return (
            <Line isAnimationActive={animate}
              key={yKey.id}
              yAxisId='left'
              type='monotone'
              name={getYLabel(yKey)}
              dataKey={yKey.id}
              dot={false}
              strokeWidth={2}
              stroke={color}
              strokeOpacity={highlighted ? BACKGROUND_OPACITY : 1}
              strokeDasharray={dash}
            />
          )
        })}
        {highlighted && yKeys.map((yKey: AxisSettings, i: number) => {
          const { dash } = getLineStyle(i)
          return (
            <Line isAnimationActive={animate}
              key={yKey.id + SELECTED_SUFFIX}
              yAxisId='left'
              type='monotone'
              name={selectedName(yKey)}
              legendType='none'
              dataKey={yKey.id + SELECTED_SUFFIX}
              dot={false}
              strokeWidth={3}
              stroke={PICKED_COLOR}
              strokeDasharray={dash}
            />
          )
        })}
        {pickedLines()}
      </LineChart>
    )
  }

  if (visualizationData.type === 'bar') {
    // The highlighted bars sit on a hidden second x axis with the same categories, so each lands
    // exactly on its faint whole-data bar instead of beside it.
    chart = (
      <BarChart {...chartProps}>
        {Xaxis(0)}
        {highlighted && <XAxis xAxisId='selected' dataKey={visualizationData.xKey} hide />}
        {Yaxis()}
        {tooltip()}
        {legend()}
        {yKeys.map((yKey: AxisSettings, i: number) => {
          const { color } = getLineStyle(i)
          return (
            <Bar isAnimationActive={animate} key={yKey.id} yAxisId='left' dataKey={yKey.id} name={getYLabel(yKey)} fill={color} fillOpacity={highlighted ? BACKGROUND_OPACITY : 1}>
              {barCells(color)}
            </Bar>
          )
        })}
        {highlighted && yKeys.map((yKey: AxisSettings) => {
          return (
            <Bar isAnimationActive={animate}
              key={yKey.id + SELECTED_SUFFIX}
              xAxisId='selected'
              yAxisId='left'
              dataKey={yKey.id + SELECTED_SUFFIX}
              name={selectedName(yKey)}
              legendType='none'
              fill={PICKED_COLOR}
            />
          )
        })}
      </BarChart>
    )
  }

  if (visualizationData.type === 'area') {
    chart = (
      <AreaChart {...chartProps}>
        {Xaxis(20)}
        {Yaxis()}
        {tooltip()}
        {legend()}
        {yKeys.map((yKey: AxisSettings, i: number) => {
          const { color } = getLineStyle(i)
          return (
            <Area isAnimationActive={animate}
              key={yKey.id}
              yAxisId='left'
              dataKey={yKey.id}
              name={getYLabel(yKey)}
              fill={color}
              stroke={color}
              fillOpacity={highlighted ? BACKGROUND_OPACITY / 2 : 0.6}
              strokeOpacity={highlighted ? BACKGROUND_OPACITY : 1}
              type='monotone'
            />
          )
        })}
        {highlighted && yKeys.map((yKey: AxisSettings) => {
          return (
            <Area isAnimationActive={animate}
              key={yKey.id + SELECTED_SUFFIX}
              yAxisId='left'
              dataKey={yKey.id + SELECTED_SUFFIX}
              name={selectedName(yKey)}
              legendType='none'
              fill={PICKED_COLOR}
              fillOpacity={0.8}
              stroke={PICKED_COLOR}
              strokeWidth={2}
              type='monotone'
            />
          )
        })}
        {pickedLines()}
      </AreaChart>
    )
  }

  if (chart == null) return null
  return (
    <ResponsiveContainer width='100%' height='100%'>
      {chart}
    </ResponsiveContainer>
  )
}

function getLineStyle (index: number): { color: string, dash: string } {
  const COLORS = ['#3560D2', '#FF5E5E', '#FFCF60', '#1E3FCC', '#CC3F3F', '#CC9F3F']
  const DASHES = ['1', '5 5', '10 10', '5 5 10 10']

  const cell = index % (COLORS.length * DASHES.length)
  const row = index % COLORS.length
  const column = Math.floor(cell / COLORS.length)

  return { color: COLORS[row], dash: DASHES[column] }
}

// The y values in the participant's language; one ticker format for the axis, "default" when
// the series differ.
function getTickFormatter (yKeys: AxisSettings[], locale: string): (value: number) => string {
  let tickerFormat: TickerFormat | undefined

  for (const yKey of yKeys) {
    if (tickerFormat === undefined) tickerFormat = yKey.tickerFormat
    if (tickerFormat !== yKey.tickerFormat) tickerFormat = 'default'
  }

  return chartValueFormatter(tickerFormat ?? 'default', locale)
}
