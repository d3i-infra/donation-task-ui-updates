import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CheckBox } from './check_box'

function render (selected: boolean): string {
  return renderToStaticMarkup(createElement(CheckBox, { id: 'c', selected, label: 'Share this row', onSelect: () => {} }))
}

describe('CheckBox', () => {
  it('is a named button with the checkbox role and its state', () => {
    expect(render(true)).toContain('<button type="button" id="c" role="checkbox" aria-checked="true" aria-label="Share this row"')
    expect(render(false)).toContain('aria-checked="false"')
  })
  it('has decorative icons only: the state is in aria-checked', () => {
    expect(render(true).match(/<img [^>]*alt=""/g)).toHaveLength(2)
  })
})
