import { JSX, useId, useState } from 'react'
import { ReactFactoryContext } from '@eyra/feldspar'
import TextBundle from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import { ActionButton } from '../ui/buttons'
import { useDocumentLang } from '../../locale/document_lang'

// Feldspar's PropsUIPromptRadioInput, as Python sends it (port_helpers.generate_radio_prompt),
// e.g. Netflix's profile picker when an export holds several profiles.
export interface PropsUIPromptRadioInput {
  __type__: 'PropsUIPromptRadioInput'
  title: unknown
  description: unknown
  items: Array<{ id: number, value: string }>
}

type Props = PropsUIPromptRadioInput & ReactFactoryContext

/**
 * One choice from a list, in place of feldspar's RadioInput (ADR-0059). Feldspar draws each
 * choice as a clickable div with images, which the keyboard cannot reach; here they are native
 * radio buttons in a group named after the title, so Tab reaches the group and the arrow keys
 * move between the choices. Continue is disabled until one is chosen.
 */
export const RadioInput = (props: Props): JSX.Element => {
  const { items, resolve, locale } = props
  useDocumentLang(locale)
  const [selected, setSelected] = useState<number>()
  const [waiting, setWaiting] = useState(false)
  const name = useId()
  const title = resolveText(props.title, locale)
  const description = resolveText(props.description, locale)
  const continueButton = resolveText(continueButtonLabel, locale)

  function handleConfirm (): void {
    const item = selected !== undefined ? items.at(selected) : undefined
    if (item === undefined || waiting) return
    setWaiting(true)
    resolve?.({ __type__: 'PayloadString', value: item.value })
  }

  return (
    <div id='select-panel'>
      <fieldset>
        <legend className='text-bodylarge font-body text-grey1'>{title}</legend>
        {description !== '' && (
          <p className='mt-2 text-bodylarge font-body text-grey1'>{description}</p>
        )}
        <ul className='mt-4 flex flex-col gap-3'>
          {items.map((item, index) => (
            <li key={item.id}>
              <label className='inline-flex items-center gap-3 min-h-[24px] cursor-pointer text-bodylarge font-body text-grey1'>
                <input
                  type='radio'
                  name={name}
                  value={item.value}
                  checked={selected === index}
                  onChange={() => setSelected(index)}
                  className='w-5 h-5 accent-primary cursor-pointer'
                />
                {item.value}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className='mt-8 flex flex-row gap-4'>
        <ActionButton label={continueButton} onClick={handleConfirm} disabled={selected === undefined} busy={waiting} />
      </div>
    </div>
  )
}

// The same texts as our file prompt.
const continueButtonLabel = new TextBundle()
  .add('en', 'Continue')
  .add('de', 'Weiter')
  .add('it', 'Continua')
  .add('es', 'Continuar')
  .add('nl', 'Verder')
