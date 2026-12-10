import TextBundle from "@eyra/feldspar";
import { resolveText } from "../../../../locale/text";
import { ChartVisualizationData, DateFormat, Table, TickerFormat, TileDateFormat, TileValue } from "../types";
import { Interpretation } from "./interpretTimestamp";

export function formatDate(
  wallClockMs: Array<number | null>,
  format: DateFormat,
  minValues: number = 10
): [string[], Record<string, number> | null] {
  let formattedDate: string[];
  const nonNullMs = wallClockMs.filter((ms): ms is number => ms !== null);
  let domain: [number, number] | null = null;
  let formatter: (date: Date) => string = (date) => date.toISOString();

  if (format === "auto") format = autoFormatDate(nonNullMs, minValues);

  if (format === "year") formatter = (date) => date.getUTCFullYear().toString();

  if (format === "quarter") {
    formatter = (date) => {
      const year = date.getUTCFullYear().toString();
      const quarter = Math.floor(date.getUTCMonth() / 3) + 1;
      return `${year}-Q${quarter}`;
    };
  }

  if (format === "month") {
    const monthFormatter = new Intl.DateTimeFormat("default", { month: "short", timeZone: "UTC" });
    formatter = (date) => {
      const year = date.getUTCFullYear().toString();
      const month = monthFormatter.format(date);
      return `${year}-${month}`;
    };
  }

  if (format === "day") {
    const monthFormatter = new Intl.DateTimeFormat("default", { month: "short", timeZone: "UTC" });
    formatter = (date) => {
      const year = date.getUTCFullYear().toString();
      const month = monthFormatter.format(date);
      const day = date.getUTCDate().toString();
      return `${year}-${month}-${day}`;
    };
  }

  if (format === "hour") {
    const monthFormatter = new Intl.DateTimeFormat("default", { month: "short", timeZone: "UTC" });
    formatter = (date) => {
      const year = date.getUTCFullYear().toString();
      const month = monthFormatter.format(date);
      const day = date.getUTCDate().toString();
      const hour = date.getUTCHours();
      return `${year}-${month}-${day} ${hour}:00`;
    };
  }

  if (format === "month_cycle") {
    const intlFormatter = new Intl.DateTimeFormat("default", { month: "long", timeZone: "UTC" });
    formatter = (date) => intlFormatter.format(date);
    // can be any year, starting at january
    domain = [Date.UTC(2000, 0, 1), Date.UTC(2001, 0, 1)];
  }
  if (format === "weekday_cycle") {
    const intlFormatter = new Intl.DateTimeFormat("default", { weekday: "long", timeZone: "UTC" });
    formatter = (date) => intlFormatter.format(date);
    // can be any full week, starting at monday
    domain = [Date.UTC(2023, 10, 6), Date.UTC(2023, 10, 13)];
  }
  if (format === "hour_cycle") {
    const intlFormatter = new Intl.DateTimeFormat("default", { hour: "numeric", hour12: false, timeZone: "UTC" });
    formatter = (date) => intlFormatter.format(date);
    // can be any day, starting at midnight
    domain = [Date.UTC(2000, 0, 1), Date.UTC(2000, 0, 2)];
  }

  formattedDate = wallClockMs.map((ms) => (ms === null ? "" : formatter(new Date(ms))));
  if (domain == null) domain = getDomain(nonNullMs);
  const sortableDate: Record<string, number> | null = createSortable(domain, format, formatter);

  return [formattedDate, sortableDate];
}

/** The concrete granularity `format` stands for over these timestamps: `auto` resolved, any
 *  other format unchanged. A chart records it, so a chip's rows and the highlighted part fall
 *  in the buckets it shows (ADR-0048). */
export function resolveDateFormat(wallClockMs: Array<number | null>, format: DateFormat, minValues: number = 10): DateFormat {
  if (format !== "auto") return format;
  return autoFormatDate(wallClockMs.filter((ms): ms is number => ms !== null), minValues);
}

function autoFormatDate(dateNumbers: number[], minValues: number): DateFormat {
  const [minTime, maxTime] = getDomain(dateNumbers);

  let autoFormat: DateFormat = "hour";
  if (maxTime - minTime > 1000 * 60 * 60 * 24 * minValues) autoFormat = "day";
  if (maxTime - minTime > 1000 * 60 * 60 * 24 * 30 * minValues) autoFormat = "month";
  if (maxTime - minTime > 1000 * 60 * 60 * 24 * 30 * 3 * minValues) autoFormat = "quarter";
  if (maxTime - minTime > 1000 * 60 * 60 * 24 * 365 * minValues) autoFormat = "year";

  return autoFormat;
}

function createSortable(
  domain: [number, number],
  interval: string,
  formatter: (date: Date) => string
): Record<string, number> | null {
  // creates a map of datestrings to sortby numbers. Also includes intervalls, so that
  // addZeroes can be used.
  const sortable: Record<string, number> = {};
  const [minTime, maxTime] = domain;

  // intervalnumbers don't need to be exact. Just small enough that they never
  // skip over an interval (e.g., month should be shortest possible month).
  // Duplicate dates are ignored in set
  let intervalNumber: number = 0;
  if (interval === "year") intervalNumber = 1000 * 60 * 60 * 24 * 364;
  if (interval === "quarter") intervalNumber = 1000 * 60 * 60 * 24 * 28 * 3;
  if (["month", "month_cycle"].includes(interval)) intervalNumber = 1000 * 60 * 60 * 24 * 28;
  if (["day", "weekday_cycle"].includes(interval)) intervalNumber = 1000 * 60 * 60 * 24;
  if (["hour", "hour_cycle"].includes(interval)) intervalNumber = 1000 * 60 * 60;

  if (intervalNumber > 0) {
    for (let i = minTime; i <= maxTime; i += intervalNumber) {
      const date = new Date(i);
      const datestring = formatter(date);
      if (sortable[datestring] !== undefined) continue;
      sortable[datestring] = i;
    }
  }

  return sortable;
}

function getDomain(numbers: number[]): [number, number] {
  let min = numbers[0];
  let max = numbers[0];
  numbers.forEach((nr) => {
    if (nr < min) min = nr;
    if (nr > max) max = nr;
  });
  return [min, max];
}

// A word: letters, marks and digits, with apostrophes or hyphens inside it ("ain't", "e-mail");
// the punctuation around it is left out. An emoji: one pictograph with its skin tone, variation
// selector and zero-width-joined parts, or a flag (two regional indicators).
const WORD = "[\\p{L}\\p{M}\\p{N}]+(?:['’\\-][\\p{L}\\p{M}\\p{N}]+)*";
const EMOJI = "\\p{RI}\\p{RI}|\\p{Extended_Pictographic}(?:\\p{EMod}|\\uFE0F|\\u200D\\p{Extended_Pictographic})*";
const TOKEN = new RegExp(`${EMOJI}|${WORD}`, "gu");
const HAS_LETTER = /\p{L}/u;
// Shown as an emoji: not ©, ® or ™, which are pictographs too but read as text.
const IS_EMOJI = /\p{Emoji_Presentation}|\uFE0F|\p{RI}/u;

/** The words and emoji of a text, as a word cloud counts them. A token of digits alone
 *  ("2024", "10") is left out, as before; HTML entities are decoded first (decodeHtmlEntities). */
export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const match of decodeHtmlEntities(text).matchAll(TOKEN)) {
    const token = match[0];
    if (HAS_LETTER.test(token) || IS_EMOJI.test(token)) tokens.push(token);
  }
  return tokens;
}

// The named entities exports carry in practice; numeric ones (&#39; &#x1F600;) are all decoded.
const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  ndash: "–", mdash: "—", hellip: "…", copy: "©", reg: "®", trade: "™",
};
const ENTITY = /&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z]+));/g;

/**
 * Text with its HTML entities decoded ("ain&#39;t" -> "ain't", "&#x1F600;" -> the emoji). Some
 * exports (YouTube's HTML Takeout) keep them in the text. The cell itself keeps them (ADR-0042):
 * this is a reading, for what a figure shows. An unknown or invalid entity stays as written.
 */
export function decodeHtmlEntities(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(ENTITY, (entity, dec?: string, hex?: string, name?: string) => {
    if (name !== undefined) return NAMED_ENTITIES[name] ?? entity;
    const code = dec !== undefined ? Number.parseInt(dec, 10) : Number.parseInt(hex ?? "", 16);
    if (!Number.isInteger(code) || code < 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return entity;
    return String.fromCodePoint(code);
  });
}

export function getTableColumn(table: Table, column: string): string[] {
  if (column === ".COUNT") {
    // special case: just return array with values of 1
    return Array(table.body.rows.length).fill("1");
  }
  const columnIndex = table.head.cells.findIndex((cell) => cell === column);
  if (columnIndex < 0) throw new Error(`column ${table.id}.${column} not found`);
  return table.body.rows.map((row) => row.cells[columnIndex]);
}

export function rescaleToRange(value: number, min: number, max: number, newMin: number, newMax: number): number {
  let scaled = (value - min) / (max - min);
  scaled = isNaN(scaled) ? 0 : scaled; // prevent NaN
  return scaled * (newMax - newMin) + newMin;
}

const displayFormatters = new Map<string, Intl.DateTimeFormat>()

export function displayTimestamp (interp: Interpretation, timeZone: string, locale: string): string | null {
  if (interp.status === 'empty') return ''
  if (interp.status !== 'instant' && interp.status !== 'local') return null
  const zone = interp.status === 'instant' ? timeZone : 'UTC'
  const key = `${locale}|${zone}`
  let fmt = displayFormatters.get(key)
  if (fmt === undefined) {
    fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium', timeZone: zone })
    displayFormatters.set(key, fmt)
  }
  return fmt.format(new Date(interp.status === 'instant' ? interp.epochMs : interp.wallClockMs))
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>()

/** Like displayTimestamp, the date only: e.g. a news article's day in the ChatGPT explorer. */
export function displayDay (interp: Interpretation, timeZone: string, locale: string): string | null {
  if (interp.status !== 'instant' && interp.status !== 'local') return null
  const zone = interp.status === 'instant' ? timeZone : 'UTC'
  const key = `${locale}|${zone}`
  let fmt = dayFormatters.get(key)
  if (fmt === undefined) {
    fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: zone })
    dayFormatters.set(key, fmt)
  }
  return fmt.format(new Date(interp.status === 'instant' ? interp.epochMs : interp.wallClockMs))
}

/**
 * The bucket a wall-clock time (milliseconds read as UTC, as wallClockColumn gives) falls in at
 * `format`, as the wall-clock milliseconds that stand for it: the start of its year, month or day,
 * or for a cycle a fixed day carrying its hour, weekday or month. Equal buckets give equal
 * numbers, so a tile can count them (prepareTilesData.ts) and formatWallBucket name them.
 */
export function wallBucket (wallMs: number, format: TileDateFormat): number {
  const d = new Date(wallMs)
  switch (format) {
    case 'year': return Date.UTC(d.getUTCFullYear(), 0, 1)
    case 'month': return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
    case 'day': return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
    case 'hour_cycle': return Date.UTC(2000, 0, 1, d.getUTCHours())
    // 6 November 2023 is a Monday.
    case 'weekday_cycle': return Date.UTC(2023, 10, 6 + ((d.getUTCDay() + 6) % 7))
    case 'month_cycle': return Date.UTC(2000, d.getUTCMonth(), 1)
  }
}

/** A wallBucket in the participant's language: "2026", "Jun 2026", "Jun 17, 2026", "21:00–22:00",
 *  "Wednesday", "June". */
export function formatWallBucket (bucketMs: number, format: TileDateFormat, locale: string): string {
  const utc = { timeZone: 'UTC' }
  switch (format) {
    case 'year': return new Intl.DateTimeFormat(locale, { ...utc, year: 'numeric' }).format(bucketMs)
    case 'month': return new Intl.DateTimeFormat(locale, { ...utc, year: 'numeric', month: 'short' }).format(bucketMs)
    case 'day': return new Intl.DateTimeFormat(locale, { ...utc, dateStyle: 'medium' }).format(bucketMs)
    case 'hour_cycle': {
      // Always the 24-hour clock, in every language: shorter than "9:00 PM–10:00 PM".
      const time = new Intl.DateTimeFormat(locale, { ...utc, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      return `${time.format(bucketMs)}–${time.format(bucketMs + 3_600_000)}`
    }
    case 'weekday_cycle': return new Intl.DateTimeFormat(locale, { ...utc, weekday: 'long' }).format(bucketMs)
    case 'month_cycle': return new Intl.DateTimeFormat(locale, { ...utc, month: 'long' }).format(bucketMs)
  }
}

const tileFormatters = new Map<string, { number: Intl.NumberFormat, percent: Intl.NumberFormat }>()

/** A tile's statistic in the participant's language (tiles.tsx): numbers to one decimal, shares
 *  as whole percentages, dates at their bucket; no value as a dash. */
export function formatTileValue (value: TileValue, locale: string): string {
  let fmt = tileFormatters.get(locale)
  if (fmt === undefined) {
    fmt = {
      number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
      percent: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }),
    }
    tileFormatters.set(locale, fmt)
  }
  switch (value.kind) {
    case 'number': return fmt.number.format(value.value)
    case 'percent': return fmt.percent.format(value.value)
    case 'text': return value.value
    case 'date': return formatWallBucket(value.value, value.format, locale)
    case 'none': return '–'
  }
}

// `new Intl.DateTimeFormat` throws a RangeError for a `timeZone` the browser's ICU does not
// recognise. Callers validate a declared zone once (e.g. per table, in a memo — ADR-0035),
// not per row, and fall back to a default zone on failure.
export function isValidTimeZone(zone: string): boolean {
  try {
    void new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

// The one default display zone (bug: previously duplicated as a literal in table.tsx and
// prepareChartData.ts — ts-idiom-merged §5 items 1-2 / T41).
export const DEFAULT_DISPLAY_TIMEZONE = 'Europe/Amsterdam'

/** A table's declared `displayTimezone`, validated once and falling back to
 *  `DEFAULT_DISPLAY_TIMEZONE` for an undeclared or invalid zone. Both the table and chart
 *  paths go through this so an invalid zone can no longer reach `Intl.DateTimeFormat`
 *  unvalidated in either place (bug: the chart path used to skip validation entirely and
 *  throw — ts-idiom-merged §5 item 1). */
export function resolveDisplayTimezone(zone: string | undefined): string {
  if (zone !== undefined && isValidTimeZone(zone)) return zone
  return DEFAULT_DISPLAY_TIMEZONE
}

export function extractUrlDomain(x: string): string {
  let domain;
  try {
    const url = new URL(x);
    domain = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  } catch {
    domain = x;
  }
  return domain.trim();
}

// --- Calendar (ADR-0048) -------------------------------------------------------------------
// The calendar works in wall-clock milliseconds read as UTC, like formatDate. Its keys name one
// cell: "2021" (a year), "2021-03" (a month), "2021-03-15" (a day) or "2021-03-15T14" (an hour);
// they are what a chip holds and what selectionRows matches. Date objects stay in this file
// (ADR-0043).

export type CalendarUnit = "year" | "month" | "day" | "hour";

const HOUR_MS = 60 * 60 * 1000;

export interface CalendarParts {
  year: number;
  // 0-11
  month: number;
  day: number;
  hour: number;
  // 0 = Monday ... 6 = Sunday
  weekday: number;
}

export function calendarParts(ms: number): CalendarParts {
  const date = new Date(ms);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth(),
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    weekday: (date.getUTCDay() + 6) % 7,
  };
}

/** The start of the hour `ms` falls in. */
export function hourStart(ms: number): number {
  return Math.floor(ms / HOUR_MS) * HOUR_MS;
}

/** Wall-clock milliseconds of the start of a month, day or hour. */
export function calendarMs(year: number, month: number, day: number = 1, hour: number = 0): number {
  return Date.UTC(year, month, day, hour);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

const pad = (n: number): string => String(n).padStart(2, "0");

export function calendarKey(ms: number, unit: CalendarUnit): string {
  const p = calendarParts(ms);
  if (unit === "year") return String(p.year);
  const month = `${p.year}-${pad(p.month + 1)}`;
  if (unit === "month") return month;
  const day = `${month}-${pad(p.day)}`;
  return unit === "day" ? day : `${day}T${pad(p.hour)}`;
}

const KEY = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T(\d{2}))?)?)?$/;

/** What a key covers: its unit and [start, end) in wall-clock milliseconds; undefined when the
 *  key is not one. */
export function calendarRange(key: string): { unit: CalendarUnit; start: number; end: number } | undefined {
  const m = KEY.exec(key);
  if (m == null) return undefined;
  const year = Number(m[1]);
  if (m[2] === undefined) return { unit: "year", start: Date.UTC(year, 0, 1), end: Date.UTC(year + 1, 0, 1) };
  const month = Number(m[2]) - 1;
  if (m[3] === undefined) return { unit: "month", start: Date.UTC(year, month, 1), end: Date.UTC(year, month + 1, 1) };
  const day = Number(m[3]);
  if (m[4] === undefined) return { unit: "day", start: Date.UTC(year, month, day), end: Date.UTC(year, month, day + 1) };
  const hour = Number(m[4]);
  return { unit: "hour", start: Date.UTC(year, month, day, hour), end: Date.UTC(year, month, day, hour + 1) };
}

const labelFormats: Record<CalendarUnit, Intl.DateTimeFormatOptions> = {
  year: { year: "numeric", timeZone: "UTC" },
  month: { month: "long", year: "numeric", timeZone: "UTC" },
  day: { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },
  hour: { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" },
};
const labelFormatters = new Map<string, Intl.DateTimeFormat>();

/** A key as the participant reads it: "2021", "March 2021", "15 March 2021", and an hour as
 *  its day and range: "15 March 2021, 14:00–15:00". */
export function calendarLabel(key: string, locale: string): string {
  const range = calendarRange(key);
  if (range === undefined) return key;
  if (range.unit === "hour") {
    const day = calendarLabel(key.slice(0, 10), locale);
    return `${day}, ${hourRangeLabel(calendarParts(range.start).hour, locale)}`;
  }
  const id = `${locale}|${range.unit}`;
  let formatter = labelFormatters.get(id);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, labelFormats[range.unit]);
    labelFormatters.set(id, formatter);
  }
  return formatter.format(new Date(range.start));
}

const nameCache = new Map<string, { months: string[]; weekdays: string[] }>();

/** Short month names (January first) and weekday names (Monday first) in the UI locale. */
export function calendarNames(locale: string): { months: string[]; weekdays: string[] } {
  let names = nameCache.get(locale);
  if (names === undefined) {
    const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
    names = {
      months: Array.from({ length: 12 }, (_, i) => month.format(new Date(Date.UTC(2021, i, 1)))),
      // 2021-03-01 was a Monday.
      weekdays: Array.from({ length: 7 }, (_, i) => weekday.format(new Date(Date.UTC(2021, 2, 1 + i)))),
    };
    nameCache.set(locale, names);
  }
  return names;
}

const timeFormatters = new Map<string, Intl.DateTimeFormat>();

/** The clock time an hour starts at, in the UI locale: "14:00" (24-hour clock). */
export function hourLabel(hour: number, locale: string): string {
  let formatter = timeFormatters.get(locale);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
    timeFormatters.set(locale, formatter);
  }
  return formatter.format(new Date(Date.UTC(2000, 0, 1, hour)));
}

/** The hour as a range of clock times: "14:00–15:00"; the last hour of a day ends at 24:00. */
export function hourRangeLabel(hour: number, locale: string): string {
  const end = hour === 23 ? hourLabel(0, locale).replace(/^0?0/, "24") : hourLabel(hour + 1, locale);
  return `${hourLabel(hour, locale)}\u2013${end}`;
}

const clockFormatters = new Map<string, Intl.DateTimeFormat>();

/** The clock time of a wall-clock moment, in the UI locale: "14:05" (24-hour clock). */
export function clockLabel(ms: number, locale: string): string {
  let formatter = clockFormatters.get(locale);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
    clockFormatters.set(locale, formatter);
  }
  return formatter.format(new Date(ms));
}

/**
 * How a chart's x values read, in the participant's language: "mrt 2024" for a month, "12 mrt
 * 2024" for a day. The values themselves stay as the worker made them (it has no locale), since
 * chips and the rows behind a pick are keyed on them (ADR-0048); only what is shown changes. A
 * date axis' points carry their bucket's time in `__sortBy`, which is what is formatted. Other x
 * values are shown as they are.
 */
export function chartXLabeler (data: ChartVisualizationData, locale: string): (value: string) => string {
  const format = data.dateFormat
  if (format === undefined || format === 'auto') return (value) => value
  const formatMs = bucketFormatter(format, locale)
  const labels = new Map<string, string>()
  for (const d of data.data) {
    const ms = d.__sortBy
    if (typeof ms === 'number') labels.set(String(d[data.xKey]), formatMs(ms))
  }
  return (value) => labels.get(value) ?? value
}

// One formatter per chart, built before the loop over its points (ADR-0035). The times are
// wall-clock milliseconds read as UTC, as formatDate above makes them.
function bucketFormatter (format: Exclude<DateFormat, 'auto'>, locale: string): (ms: number) => string {
  const utc = { timeZone: 'UTC' }
  switch (format) {
    case 'year': {
      const f = new Intl.DateTimeFormat(locale, { ...utc, year: 'numeric' })
      return (ms) => f.format(ms)
    }
    case 'quarter': {
      const pattern = resolveText(quarterText, locale)
      return (ms) => {
        const d = new Date(ms)
        return pattern.replace('{q}', String(Math.floor(d.getUTCMonth() / 3) + 1)).replace('{y}', String(d.getUTCFullYear()))
      }
    }
    case 'month': {
      const f = new Intl.DateTimeFormat(locale, { ...utc, year: 'numeric', month: 'short' })
      return (ms) => f.format(ms)
    }
    case 'day': {
      const f = new Intl.DateTimeFormat(locale, { ...utc, dateStyle: 'medium' })
      return (ms) => f.format(ms)
    }
    case 'hour': {
      const f = new Intl.DateTimeFormat(locale, { ...utc, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      return (ms) => f.format(ms)
    }
    case 'month_cycle': {
      const f = new Intl.DateTimeFormat(locale, { ...utc, month: 'long' })
      return (ms) => f.format(ms)
    }
    case 'weekday_cycle': {
      const f = new Intl.DateTimeFormat(locale, { ...utc, weekday: 'long' })
      return (ms) => f.format(ms)
    }
    case 'hour_cycle': {
      // The 24-hour clock in every language, as the tiles and the calendar show hours.
      const f = new Intl.DateTimeFormat(locale, { ...utc, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      return (ms) => f.format(ms)
    }
  }
}

/** A chart's value in the participant's language: "12.000" and "1.234,56" in Dutch; a share as
 *  a percentage, "45 %" where the language spaces it. */
export function chartValueFormatter (format: TickerFormat, locale: string): (value: number) => string {
  if (format === 'percent') {
    const f = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
    return (value) => f.format(value / 100)
  }
  const f = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  return (value) => f.format(value)
}

// A quarter of a year. de/it/es are provisional, like the rest of those locales.
const quarterText = new TextBundle()
  .add('en', 'Q{q} {y}')
  .add('nl', 'K{q} {y}')
  .add('de', 'Q{q} {y}')
  .add('it', 'T{q} {y}')
  .add('es', 'T{q} {y}')
