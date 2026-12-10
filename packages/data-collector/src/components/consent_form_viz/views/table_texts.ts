import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../locale/text'

/** The table's texts (table.tsx), which its cards also use in other views (timeline.tsx). */
export function getTranslations (locale: string): Record<string, string> {
  return resolveAll(translations, locale)
}

// de/it/es are provisional machine translations, like the rest of those locales.
const translations = {
  delete: new TextBundle()
    .add('en', 'Delete')
    .add('nl', 'Verwijder')
    .add('de', 'Löschen')
    .add('it', 'Elimina')
    .add('es', 'Eliminar'),
  deleteRow: new TextBundle()
    .add('en', 'Delete row')
    .add('nl', 'Rij verwijderen')
    .add('de', 'Zeile löschen')
    .add('it', 'Elimina riga')
    .add('es', 'Eliminar fila'),
  /** {n}: number of rows shown after search. */
  deleteShown: new TextBundle()
    .add('en', 'Delete all {n} shown')
    .add('nl', 'Alle {n} getoonde verwijderen')
    .add('de', 'Alle {n} angezeigten löschen')
    .add('it', 'Elimina tutte le {n} mostrate')
    .add('es', 'Eliminar las {n} mostradas'),
  expandHint: new TextBundle()
    .add('en', 'Click to show the full row')
    .add('nl', 'Klik om de hele rij te tonen')
    .add('de', 'Klicken, um die ganze Zeile anzuzeigen')
    .add('it', 'Clicchi per mostrare l\'intera riga')
    .add('es', 'Haga clic para mostrar la fila completa'),
  collapseHint: new TextBundle()
    .add('en', 'Click to show less')
    .add('nl', 'Klik om minder te tonen')
    .add('de', 'Klicken, um weniger anzuzeigen')
    .add('it', 'Clicchi per mostrare meno')
    .add('es', 'Haga clic para mostrar menos'),
  showRow: new TextBundle()
    .add('en', 'Show full row')
    .add('nl', 'Hele rij tonen')
    .add('de', 'Ganze Zeile anzeigen')
    .add('it', 'Mostra l\'intera riga')
    .add('es', 'Mostrar la fila completa'),
  showLess: new TextBundle()
    .add('en', 'Show less')
    .add('nl', 'Minder tonen')
    .add('de', 'Weniger anzeigen')
    .add('it', 'Mostra meno')
    .add('es', 'Mostrar menos'),
  scrollsSideways: new TextBundle()
    .add('en', 'scrolls sideways')
    .add('nl', 'schuift opzij')
    .add('de', 'seitlich scrollbar')
    .add('it', 'scorre di lato')
    .add('es', 'se desplaza de lado'),
  expandColumn: new TextBundle()
    .add('en', 'Show full row')
    .add('nl', 'Hele rij tonen')
    .add('de', 'Ganze Zeile anzeigen')
    .add('it', 'Mostra l\'intera riga')
    .add('es', 'Mostrar la fila completa'),
  readMore: new TextBundle()
    .add('en', 'Read more')
    .add('nl', 'Lees meer')
    .add('de', 'Weiterlesen')
    .add('it', 'Leggi tutto')
    .add('es', 'Leer más'),
  readMoreHint: new TextBundle()
    .add('en', 'Click to read the full text')
    .add('nl', 'Klik om de volledige tekst te lezen')
    .add('de', 'Klicken, um den ganzen Text zu lesen')
    .add('it', 'Clicchi per leggere il testo completo')
    .add('es', 'Haga clic para leer el texto completo'),
  /** The table's name after its title: the rows left by deletions, search and filters. */
  oneRow: new TextBundle()
    .add('en', '1 row')
    .add('nl', '1 rij')
    .add('de', '1 Zeile')
    .add('it', '1 riga')
    .add('es', '1 fila'),
  /** {n}: the rows left by deletions, search and filters. */
  nRows: new TextBundle()
    .add('en', '{n} rows')
    .add('nl', '{n} rijen')
    .add('de', '{n} Zeilen')
    .add('it', '{n} righe')
    .add('es', '{n} filas')
}
