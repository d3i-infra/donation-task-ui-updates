import { createContext } from 'react'

// The consent page's UI locale, for small pieces of text deep in a view that would otherwise need
// it passed down through every component on the way (new_tab_note.tsx). Provided by
// consent_form_viz.tsx.
export const LocaleContext = createContext('en')
