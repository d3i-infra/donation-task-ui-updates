import { JSX, useEffect, useRef } from 'react'
import { BodyLarge, ReactFactoryContext } from '@eyra/feldspar'
import { resolveText } from '../../locale/text'
import { ActionButton } from '../ui/buttons'
import { useDocumentLang } from '../../locale/document_lang'

// Feldspar's PropsUIPromptConfirm, as Python sends it: the retry question, the error pages and
// the end of the task.
export interface PropsUIPromptConfirm {
  __type__: 'PropsUIPromptConfirm'
  text: unknown
  ok: unknown
  cancel?: unknown
}

type Props = PropsUIPromptConfirm & ReactFactoryContext

/**
 * A message with one or two answers, in place of feldspar's Confirm (ADR-0059): the same look,
 * with native buttons. When it appears, focus moves to the message, so a screen reader reads it
 * (an error or a question the participant must answer) and the answers are the next Tab stops.
 */
export const Confirm = (props: Props): JSX.Element => {
  const { resolve, locale } = props
  useDocumentLang(locale)
  const text = resolveText(props.text, locale)
  const ok = resolveText(props.ok, locale)
  const cancel = props.cancel !== undefined && props.cancel !== null ? resolveText(props.cancel, locale) : undefined
  const messageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messageRef.current?.focus({ preventScroll: true })
  }, [text])

  return (
    <>
      {/* Focusable only from script (tabIndex -1), and drawn without a focus ring: it is text. */}
      <div ref={messageRef} tabIndex={-1} style={{ outline: 'none' }}>
        <BodyLarge text={text} margin='mb-4' />
      </div>
      <div className='flex flex-row gap-4'>
        <ActionButton label={ok} onClick={() => resolve?.({ __type__: 'PayloadTrue', value: true })} color='text-grey1 bg-tertiary' />
        {cancel !== undefined && (
          <ActionButton label={cancel} onClick={() => resolve?.({ __type__: 'PayloadFalse', value: false })} color='text-white bg-primary' />
        )}
      </div>
    </>
  )
}
