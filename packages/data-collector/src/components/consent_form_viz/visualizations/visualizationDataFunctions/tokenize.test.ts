import { decodeHtmlEntities, tokenize } from './util'

describe('decodeHtmlEntities', () => {
  it('decodes numeric and common named entities', () => {
    expect(decodeHtmlEntities('ain&#39;t')).toBe("ain't")
    expect(decodeHtmlEntities('Tom &amp; Jerry &quot;live&quot;')).toBe('Tom & Jerry "live"')
    expect(decodeHtmlEntities('smile &#x1F600;')).toBe('smile \u{1F600}')
    expect(decodeHtmlEntities('it&rsquo;s')).toBe('it’s')
  })
  it('leaves unknown and invalid entities as written', () => {
    expect(decodeHtmlEntities('&bogus; &#xD800; &#99999999; a & b')).toBe('&bogus; &#xD800; &#99999999; a & b')
  })
})

describe('tokenize', () => {
  it('keeps apostrophes and hyphens inside a word and drops the punctuation around it', () => {
    expect(tokenize("Ain&#39;t it (great), e-mail?")).toEqual(["Ain't", 'it', 'great', 'e-mail'])
  })
  it('keeps emoji as words of their own, joined sequences and flags whole', () => {
    const family = '\u{1F468}‍\u{1F469}‍\u{1F467}'
    expect(tokenize(`fun\u{1F602} ${family} \u{1F44D}\u{1F3FD} \u{1F1F3}\u{1F1F1}`)).toEqual(['fun', '\u{1F602}', family, '\u{1F44D}\u{1F3FD}', '\u{1F1F3}\u{1F1F1}'])
  })
  it('leaves out numbers alone and symbols that read as text', () => {
    expect(tokenize('top 10 of 2024 Brand™ ©')).toEqual(['top', 'of', 'Brand'])
    expect(tokenize('mp3 2nd')).toEqual(['mp3', '2nd'])
  })
  it('keeps letters of any script', () => {
    expect(tokenize('café über 東京')).toEqual(['café', 'über', '東京'])
  })
})
