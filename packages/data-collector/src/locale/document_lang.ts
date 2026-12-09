import { useEffect } from 'react'

/**
 * Sets the page's language (<html lang>) to the participant's UI locale, so a screen reader reads
 * the text in that language's voice instead of index.html's default "en". Called by the prompts
 * a session goes through, from the first file prompt on.
 */
export function useDocumentLang (locale: string): void {
  useEffect(() => {
    if (locale !== '' && document.documentElement.lang !== locale) document.documentElement.lang = locale
  }, [locale])
}
