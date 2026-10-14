import TextBundle from '@eyra/feldspar'
import { resolveAll } from '../../../locale/text'
import { layoutTexts, LayoutTexts } from './shared_texts'

// Texts only the page-by-page layout uses; the rest come from shared_texts.ts.
// de/it/es are provisional machine translations, like the rest of those locales.

const bundles = {
  /** {i}: current step, {n}: number of steps (the tables plus the review). */
  step: new TextBundle()
    .add('en', 'Step {i} of {n}')
    .add('nl', 'Stap {i} van {n}')
    .add('de', 'Schritt {i} von {n}')
    .add('it', 'Passaggio {i} di {n}')
    .add('es', 'Paso {i} de {n}'),
  review: new TextBundle()
    .add('en', 'Review and share')
    .add('nl', 'Controleren en delen')
    .add('de', 'Prüfen und teilen')
    .add('it', 'Controlla e condividi')
    .add('es', 'Revisar y compartir'),
  reviewIntro: new TextBundle()
    .add('en', 'This is what you are about to share. To change a table, go back to it and delete the rows you do not want to share.')
    .add('nl', 'Dit is wat u gaat delen. Wilt u een tabel aanpassen, ga dan terug naar die tabel en verwijder de rijen die u niet wilt delen.')
    .add('de', 'Das ist es, was Sie teilen werden. Um eine Tabelle zu ändern, gehen Sie zu ihr zurück und löschen Sie die Zeilen, die Sie nicht teilen möchten.')
    .add('it', 'Ecco ciò che sta per condividere. Per modificare una tabella, torni a quella tabella ed elimini le righe che non desidera condividere.')
    .add('es', 'Esto es lo que va a compartir. Para cambiar una tabla, vuelva a ella y elimine las filas que no desee compartir.'),
  /** {n}: number of tables. Replaces shareAll here: by the review step every table has been viewed. */
  shareReviewed: new TextBundle()
    .add('en', 'If you choose to share, all {n} tables above are shared, without the rows you deleted.')
    .add('nl', 'Als u kiest om te delen, worden alle {n} tabellen hierboven gedeeld, zonder de rijen die u heeft verwijderd.')
    .add('de', 'Wenn Sie sich für das Teilen entscheiden, werden alle {n} Tabellen oben geteilt, ohne die Zeilen, die Sie gelöscht haben.')
    .add('it', 'Se sceglie di condividere, vengono condivise tutte le {n} tabelle qui sopra, senza le righe che ha eliminato.')
    .add('es', 'Si decide compartir, se comparten las {n} tablas de arriba, sin las filas que ha eliminado.'),
  rowsShared: new TextBundle()
    .add('en', 'Rows shared')
    .add('nl', 'Rijen gedeeld')
    .add('de', 'Geteilte Zeilen')
    .add('it', 'Righe condivise')
    .add('es', 'Filas compartidas'),
  rowsDeleted: new TextBundle()
    .add('en', 'Rows deleted')
    .add('nl', 'Rijen verwijderd')
    .add('de', 'Gelöschte Zeilen')
    .add('it', 'Righe eliminate')
    .add('es', 'Filas eliminadas'),
  goToTable: new TextBundle()
    .add('en', 'Go to table')
    .add('nl', 'Naar tabel')
    .add('de', 'Zur Tabelle')
    .add('it', 'Vai alla tabella')
    .add('es', 'Ir a la tabla')
}

export type PagedTexts = LayoutTexts & Record<keyof typeof bundles, string>

export function pagedTexts (locale: string): PagedTexts {
  return { ...layoutTexts(locale), ...(resolveAll(bundles, locale) as Record<keyof typeof bundles, string>) }
}
