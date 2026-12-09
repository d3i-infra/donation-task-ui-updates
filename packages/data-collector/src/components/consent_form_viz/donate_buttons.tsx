import { JSX, useCallback, useState } from 'react'
import { BodyLarge } from '@eyra/feldspar'
import TextBundle from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import { ActionButton } from '../ui/buttons'

interface Props {
  onDonate: () => void
  onCancel: () => void
  locale: string
  donateQuestion?: unknown
  donateButton?: unknown
}

/**
 * The share and decline buttons under the consent page, in place of feldspar's DonateButtons
 * (ADR-0059): the same texts and look, with native buttons the keyboard reaches. While the data
 * is sent the share button is busy and the question becomes "Transferring data…", announced.
 */
export const DonateButtons = ({ onDonate, onCancel, locale, donateQuestion, donateButton }: Props): JSX.Element => {
  const [waiting, setWaiting] = useState(false)
  const handleDonate = useCallback(() => {
    setWaiting(true)
    onDonate()
  }, [onDonate])

  return (
    <div>
      <div role='status' aria-live='polite'>
        <BodyLarge margin='' text={resolveText(waiting ? submittingLabel : (donateQuestion ?? donateQuestionLabel), locale)} />
      </div>
      <div className='flex flex-row gap-4 mt-4 mb-4'>
        <ActionButton label={resolveText(donateButton ?? donateButtonLabel, locale)} onClick={handleDonate} color='bg-success text-white' busy={waiting} />
        <ActionButton label={resolveText(cancelButtonLabel, locale)} onClick={onCancel} color='text-grey1' variant='label' disabled={waiting} />
      </div>
    </div>
  )
}

// Feldspar's texts, without its unsupported ro and lt.
const donateQuestionLabel = new TextBundle()
  .add('en', 'Do you want to donate the above data?')
  .add('de', 'Möchten Sie die obenstehenden Daten spenden?')
  .add('it', 'Vuole donare i dati sopra indicati?')
  .add('es', '¿Desea donar los datos anteriores?')
  .add('nl', 'Wilt u de bovenstaande gegevens doneren?')

const donateButtonLabel = new TextBundle()
  .add('en', 'Yes, donate')
  .add('de', 'Ja, spenden')
  .add('it', 'Sì, dona')
  .add('es', 'Sí, donar')
  .add('nl', 'Ja, doneer')

const cancelButtonLabel = new TextBundle()
  .add('en', 'No')
  .add('de', 'Nein')
  .add('it', 'No')
  .add('es', 'No')
  .add('nl', 'Nee')

const submittingLabel = new TextBundle()
  .add('en', 'Transferring data… Please keep this window open.')
  .add('de', 'Daten werden übertragen… Bitte lassen Sie dieses Fenster geöffnet.')
  .add('it', 'Trasferimento dati in corso… La preghiamo di mantenere questa finestra aperta.')
  .add('es', 'Transfiriendo datos… Por favor, mantenga esta ventana abierta.')
  .add('nl', 'Gegevens worden overgedragen… Houd dit venster open.')
