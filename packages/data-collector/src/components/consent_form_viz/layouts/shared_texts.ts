import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../locale/text'

// Texts that more than one layout uses (ADR-0047): written once here, so a new
// layout reuses the same wording and translations. de/it/es are provisional
// machine translations, like the rest of those locales.

const bundles = {
  /** {n}: number of tables. */
  tablesHeading: new TextBundle()
    .add('en', 'Your data is divided over {n} tables')
    .add('nl', 'Uw gegevens zijn verdeeld over {n} tabellen')
    .add('de', 'Ihre Daten sind auf {n} Tabellen verteilt')
    .add('it', 'I suoi dati sono suddivisi in {n} tabelle')
    .add('es', 'Sus datos están repartidos en {n} tablas'),
  /** {n}: number of tables. Every layout that hides tables must show this. */
  shareAll: new TextBundle()
    .add('en', 'Sharing covers all {n} tables, also the ones you have not opened.')
    .add('nl', 'U deelt alle {n} tabellen, ook de tabellen die u niet heeft geopend.')
    .add('de', 'Geteilt werden alle {n} Tabellen, auch die, die Sie nicht geöffnet haben.')
    .add('it', 'La condivisione riguarda tutte le {n} tabelle, anche quelle che non ha aperto.')
    .add('es', 'Se comparten las {n} tablas, también las que no ha abierto.'),
  /** {i}: position, {n}: number of tables. */
  position: new TextBundle()
    .add('en', '{i} of {n}')
    .add('nl', '{i} van {n}')
    .add('de', '{i} von {n}')
    .add('it', '{i} di {n}')
    .add('es', '{i} de {n}'),
  previousTable: new TextBundle()
    .add('en', 'Previous table')
    .add('nl', 'Vorige tabel')
    .add('de', 'Vorherige Tabelle')
    .add('it', 'Tabella precedente')
    .add('es', 'Tabla anterior'),
  nextTable: new TextBundle()
    .add('en', 'Next table')
    .add('nl', 'Volgende tabel')
    .add('de', 'Nächste Tabelle')
    .add('it', 'Tabella successiva')
    .add('es', 'Tabla siguiente'),
  row: new TextBundle().add('en', 'row').add('nl', 'rij').add('de', 'Zeile').add('it', 'riga').add('es', 'fila'),
  rows: new TextBundle().add('en', 'rows').add('nl', 'rijen').add('de', 'Zeilen').add('it', 'righe').add('es', 'filas')
}

export type LayoutTexts = Record<keyof typeof bundles, string>

export function layoutTexts (locale: string): LayoutTexts {
  return resolveAll(bundles, locale) as LayoutTexts
}

/** A count formatted for the locale. */
export function formatCount (n: number, locale: string): string {
  return n.toLocaleString(locale, { useGrouping: true })
}

/** "Title (12 rows)": a table's title with its row count. */
export function titleWithRows (title: string, rows: number, texts: LayoutTexts, locale: string): string {
  return `${title} (${formatCount(rows, locale)} ${rows === 1 ? texts.row : texts.rows})`
}
