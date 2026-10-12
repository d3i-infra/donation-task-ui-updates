import { useId, useMemo, useRef, useState, ReactElement } from 'react'
import TextBundle from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import { Text } from './types'
import { pauseYoutube, youtubeEmbedUrl, youtubeVideoId } from './youtube_video_player'

// Foldable explanation of the donation process at the top of the consent page,
// closed by default. A platform can replace the title and text and add a
// YouTube video (platform_info.explainer in its config). The video player is
// only created the first time the explainer is opened, and it is paused, not
// removed, when the explainer is folded, so the participant can resume.

export interface ExplainerContent {
  title?: Text
  text?: Text
  videoUrl?: string
}

interface Props extends ExplainerContent {
  locale: string
}

export const Explainer = ({ title, text, videoUrl, locale }: Props): ReactElement => {
  const [open, setOpen] = useState(false)
  const [playerCreated, setPlayerCreated] = useState(false)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const regionId = useId()

  const copy = useMemo(() => ({
    title: resolveText(title ?? defaultTitle, locale),
    text: resolveText(text ?? defaultText, locale),
    video: resolveText(videoLabel, locale)
  }), [title, text, locale])

  const videoId = useMemo(() => {
    if (videoUrl == null) return null
    const id = youtubeVideoId(videoUrl)
    if (id == null) console.error(`consent_form_viz: explainer video ${JSON.stringify(videoUrl)} is not a YouTube URL, ignoring it`)
    return id
  }, [videoUrl])

  function toggle (): void {
    if (open) {
      pauseYoutube(frameRef.current)
    } else {
      setPlayerCreated(true)
    }
    setOpen(!open)
  }

  return (
    <div className='mb-6 md:mb-8'>
      <button
        type='button'
        aria-expanded={open}
        aria-controls={regionId}
        onClick={toggle}
        className='flex items-center gap-2 text-primary font-body text-bodymedium font-semibold cursor-pointer hover:underline'
      >
        <span className={`motion-safe:transition-transform motion-safe:duration-200 ${open ? 'rotate-90' : ''}`}>
          {chevronIcon}
        </span>
        {copy.title}
      </button>
      <div id={regionId} hidden={!open} className='mt-2 ml-[7px] max-w-3xl border-l-4 border-primary bg-primary/10 px-4 py-3'>
        <div className='text-bodymedium font-body text-grey1 whitespace-pre-line'>{copy.text}</div>
        {videoId != null && playerCreated && (
          <iframe
            ref={frameRef}
            className='mt-4 w-full aspect-video rounded'
            src={youtubeEmbedUrl(videoId)}
            title={`${copy.video}: ${copy.title}`}
            allow='encrypted-media; picture-in-picture; fullscreen'
            allowFullScreen
            referrerPolicy='strict-origin-when-cross-origin'
          />
        )}
      </div>
    </div>
  )
}

const chevronIcon = (
  <svg
    className='h-4 w-4'
    fill='none'
    stroke='currentColor'
    strokeWidth='2.5'
    viewBox='0 0 24 24'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
  >
    <path strokeLinecap='round' strokeLinejoin='round' d='M9 5l7 7-7 7' />
  </svg>
)

// de/it/es are provisional machine translations, like the rest of those locales.
const defaultTitle = new TextBundle()
  .add('en', 'How does it work?')
  .add('nl', 'Hoe werkt het?')
  .add('de', 'Wie funktioniert das?')
  .add('it', 'Come funziona?')
  .add('es', '¿Cómo funciona?')

const defaultText = new TextBundle()
  .add('en', 'Not all the data from the archive you just uploaded are needed for research. The research team has selected only the data that are needed to answer their research questions. Below you can review for each selected type of data what information from your archive will be shared when you choose to donate. You can inspect every item and remove anything you do not want to share. Use the search field to find specific items.\n\nUntil you choose to share using the button at the bottom of the page, all data on this page stays with you on your device.')
  .add('nl', 'Niet alle gegevens uit het archief dat u zojuist heeft geüpload zijn nodig voor onderzoek. Het onderzoeksteam heeft alleen de gegevens geselecteerd die nodig zijn om hun onderzoeksvragen te beantwoorden. Hieronder kunt u voor elk type gegevens dat is geselecteerd bekijken welke informatie uit uw archief zal worden gedeeld als u kiest om te doneren. U kunt elk item inspecteren en alles verwijderen wat u niet wilt delen. Gebruik het zoekveld om specifieke items te vinden.\n\nAlle gegevens op deze pagina blijven bij u, op uw apparaat, totdat u besluit ze te delen met de knop onderaan de pagina.')
  .add('de', 'Nicht alle Daten aus dem Archiv, das Sie gerade hochgeladen haben, werden für die Forschung benötigt. Das Forschungsteam hat nur die Daten ausgewählt, die benötigt werden, um seine Forschungsfragen zu beantworten. Unten können Sie für jeden ausgewählten Datentyp überprüfen, welche Informationen aus Ihrem Archiv geteilt werden, wenn Sie sich für die Spende entscheiden. Sie können jedes Element überprüfen und alles entfernen, was Sie nicht teilen möchten. Verwenden Sie das Suchfeld, um bestimmte Elemente zu finden.\n\nBis Sie sich entscheiden, die Daten mit der Schaltfläche am unteren Rand der Seite zu teilen, bleiben alle Daten auf dieser Seite bei Ihnen auf Ihrem Gerät.')
  .add('it', 'Non tutti i dati dell\'archivio che ha appena caricato sono necessari per la ricerca. Il gruppo di ricerca ha selezionato solo i dati necessari per rispondere alle sue domande di ricerca. Qui sotto può verificare, per ogni tipo di dati selezionato, quali informazioni del suo archivio verranno condivise se sceglie di donarle. Può esaminare ogni elemento e rimuovere tutto ciò che non desidera condividere. Usi il campo di ricerca per trovare elementi specifici.\n\nFinché non sceglie di condividere con il pulsante in fondo alla pagina, tutti i dati di questa pagina restano sul suo dispositivo.')
  .add('es', 'No todos los datos del archivo que acaba de subir son necesarios para la investigación. El equipo de investigación ha seleccionado solo los datos necesarios para responder a sus preguntas de investigación. A continuación puede revisar, para cada tipo de datos seleccionado, qué información de su archivo se compartirá si decide donarla. Puede examinar cada elemento y eliminar todo lo que no desee compartir. Use el campo de búsqueda para encontrar elementos concretos.\n\nHasta que decida compartir con el botón al final de la página, todos los datos de esta página permanecen en su dispositivo.')

const videoLabel = new TextBundle()
  .add('en', 'Video')
  .add('nl', 'Video')
  .add('de', 'Video')
  .add('it', 'Video')
  .add('es', 'Vídeo')
