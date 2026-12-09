import { ChangeEvent, JSX, useRef, useState } from 'react'
import { BodyLarge, BodySmall, ReactFactoryContext } from '@eyra/feldspar'
import TextBundle from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import { ActionButton } from '../ui/buttons'
import { useDocumentLang } from '../../locale/document_lang'

// Feldspar's PropsUIPromptFileInput, as Python sends it.
export interface PropsUIPromptFileInput {
  __type__: 'PropsUIPromptFileInput'
  description: unknown
  extensions: string
}

type Props = PropsUIPromptFileInput & ReactFactoryContext

/**
 * The single-file prompt, in place of feldspar's FileInput (ADR-0059): the same texts and look,
 * with native buttons, so "Choose file" and "Continue" work from the keyboard. Continue is
 * disabled until a file is chosen; the chosen file is announced.
 */
export const FileInput = (props: Props): JSX.Element => {
  const [waiting, setWaiting] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File>()
  const input = useRef<HTMLInputElement>(null)
  const { resolve, locale } = props
  useDocumentLang(locale)
  const copy = {
    description: resolveText(props.description, locale),
    note: resolveText(note, locale),
    placeholder: resolveText(placeholder, locale),
    selectButton: resolveText(selectButtonLabel, locale),
    continueButton: resolveText(continueButtonLabel, locale),
    chosen: resolveText(chosenLabel, locale),
  }

  function handleSelect (event: ChangeEvent<HTMLInputElement>): void {
    const files = event.target.files
    if (files != null && files.length > 0) setSelectedFile(files[0])
  }

  function handleConfirm (): void {
    if (selectedFile !== undefined && !waiting) {
      setWaiting(true)
      resolve?.({ __type__: 'PayloadFile', value: selectedFile })
    }
  }

  return (
    <div id='select-panel'>
      <div className='flex-wrap text-bodylarge font-body text-grey1 text-left'>
        {copy.description}
      </div>
      <div className='mt-8' />
      <div className='p-6 border-grey4 border-2 rounded'>
        <input ref={input} id='input' type='file' className='hidden' accept={props.extensions} onChange={handleSelect} />
        <div className='flex flex-col sm:flex-row gap-2 sm:gap-4 sm:items-center'>
          <BodyLarge text={selectedFile?.name ?? copy.placeholder} margin='' color={selectedFile === undefined ? 'text-grey2' : 'text-grey1'} />
          <div className='grow' />
          <div className='flex flex-row'>
            <ActionButton label={copy.selectButton} onClick={() => input.current?.click()} color='bg-tertiary text-grey1' />
          </div>
        </div>
      </div>
      <p className='sr-only' role='status' aria-live='polite'>
        {selectedFile !== undefined ? copy.chosen.replace('{name}', selectedFile.name) : ''}
      </p>
      <div className='mt-4' />
      <BodySmall text={copy.note} margin='' />
      <div className='mt-8' />
      <div className='flex flex-row gap-4'>
        <ActionButton label={copy.continueButton} onClick={handleConfirm} disabled={selectedFile === undefined} busy={waiting} />
      </div>
    </div>
  )
}


// Feldspar's texts, without its unsupported ro and lt.
const continueButtonLabel = new TextBundle()
  .add('en', 'Continue')
  .add('de', 'Weiter')
  .add('it', 'Continua')
  .add('es', 'Continuar')
  .add('nl', 'Verder')

const selectButtonLabel = new TextBundle()
  .add('en', 'Choose file')
  .add('de', 'Datei auswählen')
  .add('it', 'Scegli file')
  .add('es', 'Elegir archivo')
  .add('nl', 'Kies bestand')

const note = new TextBundle()
  .add('en', 'Note: The process to extract the correct data from the file is done on your own device. No data is stored or sent yet.')
  .add('de', 'Hinweis: Der Prozess zur Extraktion der richtigen Daten aus der Datei erfolgt auf Ihrem eigenen Gerät. Es werden noch keine Daten gespeichert oder gesendet.')
  .add('it', 'Nota: Il processo per estrarre i dati corretti dal file viene eseguito sul Suo dispositivo. Nessun dato viene ancora memorizzato o inviato.')
  .add('es', 'Nota: El proceso para extraer los datos correctos del archivo se realiza en su propio dispositivo. Aún no se almacena ni se envía ningún dato.')
  .add('nl', 'Let op: Het proces om de juiste gegevens uit het bestand te halen wordt uitgevoerd op uw eigen apparaat. Er worden nog geen gegevens opgeslagen of verzonden.')

const placeholder = new TextBundle()
  .add('en', 'E.g. data.zip')
  .add('de', 'Z.B. data.zip')
  .add('it', 'Esempio: data.zip')
  .add('es', 'Ejemplo: data.zip')
  .add('nl', 'Voorbeeld: data.zip')

const chosenLabel = new TextBundle()
  .add('en', '{name} chosen')
  .add('de', '{name} ausgewählt')
  .add('it', '{name} scelto')
  .add('es', '{name} elegido')
  .add('nl', '{name} gekozen')
