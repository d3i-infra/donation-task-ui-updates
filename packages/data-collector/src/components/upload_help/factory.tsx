import { PromptFactory, ReactFactoryContext } from '@eyra/feldspar'
import { UploadHelp } from './upload_help'
import { PropsUIPromptUploadHelp } from './types'

export class UploadHelpFactory implements PromptFactory {
  create (body: unknown, context: ReactFactoryContext) {
    if (this.isBody(body)) {
      return <UploadHelp {...body} {...context} />
    }
    return null
  }

  private isBody (body: unknown): body is PropsUIPromptUploadHelp {
    return (body as PropsUIPromptUploadHelp)?.__type__ === 'PropsUIPromptUploadHelp'
  }
}
