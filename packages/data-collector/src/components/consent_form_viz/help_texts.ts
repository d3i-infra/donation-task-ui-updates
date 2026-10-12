import TextBundle from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import type { VisualizationType } from './visualization_plugin/types'

// Default help for the consent page: what a table or figure shows and how to
// use it. A platform can replace any of these per table or per visualization
// with a `help` text in its config. de/it/es are provisional machine
// translations, like the rest of those locales.

const tableHelp = new TextBundle()
  .add('en', 'This table shows data taken from the file you selected. If you agree to share, only this data is shared, nothing else from the file. Use the search field to find specific items: the table and the figures below it then only show the matching rows.')
  .add('nl', 'Deze tabel toont gegevens uit het bestand dat je hebt gekozen. Als je ermee instemt om te delen, worden alleen deze gegevens gedeeld en niets anders uit het bestand. Gebruik het zoekveld om specifieke items te vinden: de tabel en de figuren eronder tonen dan alleen de rijen die overeenkomen.')
  .add('de', 'Diese Tabelle zeigt Daten aus der Datei, die du ausgewählt hast. Wenn du dem Teilen zustimmst, werden nur diese Daten geteilt, nichts anderes aus der Datei. Mit dem Suchfeld findest du bestimmte Einträge: Die Tabelle und die Abbildungen darunter zeigen dann nur die passenden Zeilen.')
  .add('it', 'Questa tabella mostra i dati presi dal file che hai selezionato. Se accetti di condividere, vengono condivisi solo questi dati, nient\'altro dal file. Usa il campo di ricerca per trovare elementi specifici: la tabella e le figure sottostanti mostreranno solo le righe corrispondenti.')
  .add('es', 'Esta tabla muestra datos tomados del archivo que has seleccionado. Si aceptas compartir, solo se comparten estos datos, nada más del archivo. Usa el campo de búsqueda para encontrar elementos concretos: la tabla y las figuras de debajo mostrarán solo las filas que coincidan.')

const tableDeleteHelp = new TextBundle()
  .add('en', 'To leave rows out, select them and choose Delete. Deleted rows are not shared. Undo brings back the rows you deleted last.')
  .add('nl', 'Wil je rijen weglaten, selecteer ze dan en kies Verwijder. Verwijderde rijen worden niet gedeeld. Met Herstel komen de rijen terug die je het laatst hebt verwijderd.')
  .add('de', 'Um Zeilen auszulassen, wähle sie aus und klicke auf Löschen. Gelöschte Zeilen werden nicht geteilt. Rückgängig holt die zuletzt gelöschten Zeilen zurück.')
  .add('it', 'Per escludere delle righe, selezionale e scegli Elimina. Le righe eliminate non vengono condivise. Annulla ripristina le ultime righe eliminate.')
  .add('es', 'Para dejar fuera algunas filas, selecciónalas y elige Eliminar. Las filas eliminadas no se comparten. Deshacer recupera las últimas filas que eliminaste.')

const chartHelp = new TextBundle()
  .add('en', 'This chart summarises the data in the table above. The horizontal axis shows the categories or time periods found in your data, and the height of the line, bar or area shows how much data falls into each of them. Point at or tap the chart to see the exact values; the legend explains what each colour stands for.')
  .add('nl', 'Deze grafiek vat de gegevens in de tabel hierboven samen. De horizontale as toont de categorieën of tijdsperioden in jouw gegevens, en de hoogte van de lijn, balk of vlak laat zien hoeveel gegevens daarbij horen. Wijs de grafiek aan of tik erop om de precieze waarden te zien; de legenda legt uit waar elke kleur voor staat.')
  .add('de', 'Dieses Diagramm fasst die Daten in der Tabelle oben zusammen. Die waagerechte Achse zeigt die Kategorien oder Zeiträume in deinen Daten, und die Höhe der Linie, des Balkens oder der Fläche zeigt, wie viele Daten jeweils darauf entfallen. Zeige auf das Diagramm oder tippe darauf, um die genauen Werte zu sehen; die Legende erklärt, wofür jede Farbe steht.')
  .add('it', 'Questo grafico riassume i dati della tabella qui sopra. L\'asse orizzontale mostra le categorie o i periodi di tempo presenti nei tuoi dati, e l\'altezza della linea, della barra o dell\'area indica quanti dati rientrano in ciascuno. Punta o tocca il grafico per vedere i valori esatti; la legenda spiega cosa rappresenta ogni colore.')
  .add('es', 'Este gráfico resume los datos de la tabla de arriba. El eje horizontal muestra las categorías o periodos de tiempo de tus datos, y la altura de la línea, barra o área indica cuántos datos corresponden a cada uno. Señala o toca el gráfico para ver los valores exactos; la leyenda explica qué representa cada color.')

const wordcloudHelp = new TextBundle()
  .add('en', 'These are the words that appear most often in the table above: the bigger the word, the more often it was used. Very common words such as "the" and "and" are left out.')
  .add('nl', 'Dit zijn de woorden die het vaakst voorkomen in de tabel hierboven: hoe groter het woord, hoe vaker het is gebruikt. Veelvoorkomende woorden zoals "de" en "en" zijn weggelaten.')
  .add('de', 'Das sind die Wörter, die in der Tabelle oben am häufigsten vorkommen: Je größer das Wort, desto öfter wurde es verwendet. Sehr häufige Wörter wie „der“ und „und“ sind ausgelassen.')
  .add('it', 'Queste sono le parole che compaiono più spesso nella tabella qui sopra: più grande è la parola, più spesso è stata usata. Le parole molto comuni come "il" ed "e" sono escluse.')
  .add('es', 'Estas son las palabras que aparecen con más frecuencia en la tabla de arriba: cuanto más grande es la palabra, más veces se ha usado. Se omiten palabras muy comunes como "el" e "y".')

const figureHelp: Record<VisualizationType['type'], TextBundle> = {
  line: chartHelp,
  bar: chartHelp,
  area: chartHelp,
  wordcloud: wordcloudHelp
}

/** Default help for a consent table; the delete instructions only when the table offers delete. */
export function defaultTableHelp (deleteOption: boolean, locale: string): string {
  const base = resolveText(tableHelp, locale)
  return deleteOption ? `${base}\n\n${resolveText(tableDeleteHelp, locale)}` : base
}

/** Default help for a visualization type. */
export function defaultFigureHelp (type: VisualizationType['type'], locale: string): string {
  return resolveText(figureHelp[type], locale)
}
