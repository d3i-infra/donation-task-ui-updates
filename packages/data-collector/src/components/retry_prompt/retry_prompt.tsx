import {
  BodyLarge,
  ReactFactoryContext,
} from "@eyra/feldspar"
import { ActionButton } from "../ui/buttons"
import { resolveText } from "../../locale/text"
import { PropsUIPromptRetry } from "./types"

type Props = PropsUIPromptRetry & ReactFactoryContext

import { JSX } from 'react'

export const RetryPrompt = (props: Props): JSX.Element => {
  const { resolve } = props
  const { text, ok } = prepareCopy(props)

  function handleOk (): void {
    resolve?.({ __type__: 'PayloadTrue', value: true })
  }

  return (
    <>
      {/* Announced as soon as it appears: the file could not be used. */}
      <div role='alert'>
        <BodyLarge text={text} margin='mb-4' />
      </div>
      <div className='flex flex-row gap-4'>
        <ActionButton label={ok} onClick={handleOk} color='text-grey1 bg-tertiary' />
      </div>
    </>
  )
}

interface Copy {
  text: string
  ok: string
}

function prepareCopy ({ text, ok, locale }: Props): Copy {
  return {
    text: resolveText(text, locale),
    ok: resolveText(ok, locale),
  }
}
