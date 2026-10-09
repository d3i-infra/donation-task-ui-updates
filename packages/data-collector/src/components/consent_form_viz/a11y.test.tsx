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
import { CheckBox } from './check_box'
import { Pagination } from './pagination'
import { SearchBar } from './search_bar'

const noop = (): void => {}

describe('CheckBox', () => {
  test.failing('has no axe violations (known gap: images without alt)', async () => {
    const { container } = render(<CheckBox id='row-1' selected={false} size='w-6 h-6' onSelect={noop} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  test.failing('is exposed as a focusable checkbox (known gap: clickable div without role or tabindex)', () => {
    render(<CheckBox id='row-1' selected={false} size='w-6 h-6' onSelect={noop} />)
    expect(screen.getByRole('checkbox').tabIndex).toBeGreaterThanOrEqual(0)
  })
})

describe('Pagination', () => {
  test.failing('has no axe violations (known gap: icon-only buttons without a name)', async () => {
    const { container } = render(<Pagination page={1} setPage={noop} nPages={5} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('SearchBar', () => {
  test('has no axe violations', async () => {
    const { container } = render(<SearchBar search='' onSearch={noop} placeholder='Search' />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
