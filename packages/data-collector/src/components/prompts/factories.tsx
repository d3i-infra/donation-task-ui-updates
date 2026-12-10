import { JSX } from 'react'
import { PromptFactory, ReactFactoryContext } from '@eyra/feldspar'
import { Confirm, PropsUIPromptConfirm } from './confirm'
import { FileInput, PropsUIPromptFileInput } from './file_input'
import { PropsUIPromptRadioInput, RadioInput } from './radio_input'

// Ours in place of feldspar's own for these standard prompts (ADR-0059); App.tsx lists them
// before feldspar's, which feldspar tries last.

export class FileInputFactory implements PromptFactory {
  create (body: unknown, context: ReactFactoryContext): JSX.Element | null {
    if ((body as PropsUIPromptFileInput)?.__type__ === 'PropsUIPromptFileInput') {
      return <FileInput {...(body as PropsUIPromptFileInput)} {...context} />
    }
    return null
  }
}

export class ConfirmFactory implements PromptFactory {
  create (body: unknown, context: ReactFactoryContext): JSX.Element | null {
    if ((body as PropsUIPromptConfirm)?.__type__ === 'PropsUIPromptConfirm') {
      return <Confirm {...(body as PropsUIPromptConfirm)} {...context} />
    }
    return null
  }
}

export class RadioInputFactory implements PromptFactory {
  create (body: unknown, context: ReactFactoryContext): JSX.Element | null {
    if ((body as PropsUIPromptRadioInput)?.__type__ === 'PropsUIPromptRadioInput') {
      return <RadioInput {...(body as PropsUIPromptRadioInput)} {...context} />
    }
    return null
  }
}
