import { ReactElement, useId, useMemo, useState } from 'react'
import TextBundle, { ReactFactoryContext } from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import { PropsUIPromptUploadHelp } from './types'

type Props = PropsUIPromptUploadHelp & ReactFactoryContext

/**
 * Foldable help under the file prompt: where a downloaded file ends up on a phone, and to keep
 * the page open while it is processed. Folded by default, like the consent page's explainer;
 * a platform can replace the title and text (platform_info.upload_help).
 */
export const UploadHelp = ({ title, text, locale }: Props): ReactElement => {
  const [open, setOpen] = useState(false)
  const regionId = useId()
  const copy = useMemo(() => ({
    title: resolveText(title ?? defaultTitle, locale),
    text: resolveText(text ?? defaultText, locale)
  }), [title, text, locale])

  return (
    <div className='mt-8 mb-2'>
      <button
        type='button'
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => setOpen(!open)}
        className='flex items-center gap-2 min-h-[24px] text-primary font-body text-bodymedium font-semibold cursor-pointer hover:underline'
      >
        <span className={`motion-safe:transition-transform motion-safe:duration-200 ${open ? 'rotate-90' : ''}`}>
          <svg className='h-4 w-4' fill='none' stroke='currentColor' strokeWidth='2.5' viewBox='0 0 24 24' aria-hidden='true'>
            <path strokeLinecap='round' strokeLinejoin='round' d='M9 5l7 7-7 7' />
          </svg>
        </span>
        {copy.title}
      </button>
      <div id={regionId} hidden={!open} className='mt-2 ml-[7px] max-w-3xl border-l-4 border-primary bg-primary/10 px-4 py-3'>
        <div className='text-bodymedium font-body text-grey1 whitespace-pre-line'>{copy.text}</div>
      </div>
    </div>
  )
}

// de/it/es are provisional machine translations, like the rest of those locales.
const defaultTitle = new TextBundle()
  .add('en', 'Can\'t find your file?')
  .add('nl', 'Kunt u uw bestand niet vinden?')
  .add('de', 'Sie finden Ihre Datei nicht?')
  .add('it', 'Non trova il suo file?')
  .add('es', '¿No encuentra su archivo?')

const defaultText = new TextBundle()
  .add('en', 'On a phone, downloaded files usually end up in a Downloads folder.\n\niPhone or iPad: after tapping the button to choose a file, tap Browse and open Downloads in the Files app, or look under Recents. If the file arrived by email or is in a cloud service, save it to Files first.\n\nAndroid: after tapping the button to choose a file, open Downloads, or use the menu to browse your files. You can also look under Downloads in the Files (or My Files) app.\n\nThe file is often a zip file with the platform\'s name and a date in its name.\n\nKeep this page open while your file is processed: on a phone, switching to another app or locking the screen can stop it. Processing happens on your own device and can take a few minutes for a large file.')
  .add('nl', 'Op een telefoon komen gedownloade bestanden meestal in een map Downloads terecht.\n\niPhone of iPad: tik na de knop om een bestand te kiezen op Bladeren en open Downloads in de app Bestanden, of kijk onder Recent. Heeft u het bestand per e-mail ontvangen of staat het in een clouddienst, bewaar het dan eerst in Bestanden.\n\nAndroid: open na de knop om een bestand te kiezen Downloads, of blader via het menu door uw bestanden. U kunt ook kijken onder Downloads in de app Bestanden (of Mijn bestanden).\n\nHet bestand is vaak een zipbestand met de naam van het platform en een datum in de naam.\n\nHoud deze pagina open terwijl uw bestand wordt verwerkt: op een telefoon kan overschakelen naar een andere app of het vergrendelen van het scherm de verwerking stoppen. De verwerking gebeurt op uw eigen apparaat en kan bij een groot bestand enkele minuten duren.')
  .add('de', 'Auf einem Telefon landen heruntergeladene Dateien meist in einem Ordner „Downloads“.\n\niPhone oder iPad: Tippen Sie nach der Schaltfläche zum Auswählen einer Datei auf „Durchsuchen“ und öffnen Sie in der App „Dateien“ den Ordner „Downloads“, oder sehen Sie unter „Zuletzt verwendet“ nach. Wenn Sie die Datei per E-Mail erhalten haben oder sie in einem Cloud-Dienst liegt, speichern Sie sie zuerst in „Dateien“.\n\nAndroid: Öffnen Sie nach der Schaltfläche zum Auswählen einer Datei „Downloads“ oder durchsuchen Sie Ihre Dateien über das Menü. Sie können auch in der App „Dateien“ (oder „Eigene Dateien“) unter „Downloads“ nachsehen.\n\nDie Datei ist oft eine ZIP-Datei mit dem Namen der Plattform und einem Datum im Namen.\n\nLassen Sie diese Seite geöffnet, während Ihre Datei verarbeitet wird: Auf einem Telefon kann der Wechsel zu einer anderen App oder das Sperren des Bildschirms die Verarbeitung stoppen. Die Verarbeitung findet auf Ihrem eigenen Gerät statt und kann bei einer großen Datei einige Minuten dauern.')
  .add('it', 'Su un telefono i file scaricati finiscono di solito in una cartella Download.\n\niPhone o iPad: dopo aver toccato il pulsante per scegliere un file, tocchi Sfoglia e apra Download nell\'app File, oppure guardi in Recenti. Se ha ricevuto il file per e-mail o si trova in un servizio cloud, lo salvi prima in File.\n\nAndroid: dopo aver toccato il pulsante per scegliere un file, apra Download, oppure usi il menu per sfogliare i suoi file. Può anche cercare in Download nell\'app File (o I miei file).\n\nIl file è spesso un file zip con il nome della piattaforma e una data nel nome.\n\nTenga aperta questa pagina mentre il file viene elaborato: su un telefono, passare a un\'altra app o bloccare lo schermo può interromperne l\'elaborazione. L\'elaborazione avviene sul suo dispositivo e, per un file grande, può richiedere alcuni minuti.')
  .add('es', 'En un teléfono, los archivos descargados suelen ir a una carpeta Descargas.\n\niPhone o iPad: después de tocar el botón para elegir un archivo, toque Explorar y abra Descargas en la app Archivos, o mire en Recientes. Si recibió el archivo por correo electrónico o está en un servicio en la nube, guárdelo primero en Archivos.\n\nAndroid: después de tocar el botón para elegir un archivo, abra Descargas o use el menú para explorar sus archivos. También puede buscar en Descargas en la app Archivos (o Mis archivos).\n\nEl archivo suele ser un archivo zip con el nombre de la plataforma y una fecha en su nombre.\n\nMantenga esta página abierta mientras se procesa su archivo: en un teléfono, cambiar a otra app o bloquear la pantalla puede detener el proceso. El procesamiento se realiza en su propio dispositivo y puede tardar unos minutos con un archivo grande.')
