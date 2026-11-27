import type { Translatable } from '../file_input_multiple/types'

// d3i_props.PropsUIPromptUploadHelp: help on the file-selection page, under the file prompt.
// Both texts are optional overrides of the defaults in upload_help.tsx.
export interface PropsUIPromptUploadHelp {
  __type__: 'PropsUIPromptUploadHelp'
  title?: Translatable
  text?: Translatable
}
