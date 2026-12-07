/**
 * @jest-environment jsdom
 */
// Accessibility checks for the consent table's controls.
//
// Tests marked `test.failing` document a known accessibility gap; the title
// says what is missing. Jest reports them as passing while the gap exists and
// fails the suite once it is closed, so the marker must then be removed.
import { render, screen } from '@testing-library/react'
import { axe } from '../../test_support/axe'
import { CheckBox } from './views/check_box'
import { Pagination } from './views/pagination'
import { SearchBar } from './search_bar'

const noop = (): void => {}

describe('CheckBox', () => {
  test('has no axe violations', async () => {
    const { container } = render(<CheckBox id='row-1' selected={false} size='w-6 h-6' label='Select row 1' onSelect={noop} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  test('is exposed as a focusable, named checkbox', () => {
    render(<CheckBox id='row-1' selected={false} size='w-6 h-6' label='Select row 1' onSelect={noop} />)
    expect(screen.getByRole('checkbox', { name: 'Select row 1' }).tabIndex).toBeGreaterThanOrEqual(0)
  })
})

describe('Pagination', () => {
  test('has no axe violations', async () => {
    const { container } = render(<Pagination page={1} setPage={noop} nPages={5} locale='en' />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('SearchBar', () => {
  test('has no axe violations', async () => {
    const { container } = render(<SearchBar search='' onSearch={noop} placeholder='Search' />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
