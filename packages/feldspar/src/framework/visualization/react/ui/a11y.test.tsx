/**
 * @jest-environment jsdom
 */
// Accessibility checks for feldspar's shared UI primitives.
//
// Tests marked `test.failing` document a known accessibility gap; the title
// says what is missing. Jest reports them as passing while the gap exists and
// fails the suite once it is closed, so the marker must then be removed.
import React from 'react'
import { render, screen } from '@testing-library/react'
import { axe } from '../../../../test_support/axe'
import { IconButton, PrimaryButton } from './elements/button'
import { CheckBox } from './elements/check_box'
import { ProgressBar } from './elements/progress_bar'
import { FileInput } from './prompts/file_input'

const noop = (): void => {}

describe('PrimaryButton', () => {
  test('has no axe violations', async () => {
    const { container } = render(<PrimaryButton label='Continue' onClick={noop} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  test.failing('is in the tab order (known gap: div with role=button, no tabindex)', () => {
    render(<PrimaryButton label='Continue' onClick={noop} />)
    expect(screen.getByRole('button', { name: 'Continue' }).tabIndex).toBeGreaterThanOrEqual(0)
  })

  test.failing('exposes its disabled state (known gap: disabled is shown by styling only)', () => {
    render(<PrimaryButton label='Continue' onClick={noop} enabled={false} />)
    expect(screen.getByRole('button', { name: 'Continue' }).getAttribute('aria-disabled')).toBe('true')
  })
})

describe('IconButton', () => {
  test.failing('has no axe violations (known gap: no accessible name, image without alt)', async () => {
    const { container } = render(<IconButton icon='back.svg' onClick={noop} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('CheckBox', () => {
  test.failing('has no axe violations (known gap: no accessible name, images without alt)', async () => {
    const { container } = render(<CheckBox id='row-1' selected={false} onSelect={noop} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  test.failing('is in the tab order (known gap: role=checkbox without tabindex)', () => {
    render(<CheckBox id='row-1' selected={false} onSelect={noop} />)
    expect(screen.getByRole('checkbox').tabIndex).toBeGreaterThanOrEqual(0)
  })
})

describe('ProgressBar', () => {
  test.failing('exposes progress to assistive technology (known gap: purely visual bar, no progressbar role)', () => {
    render(<ProgressBar percentage={40} />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('40')
  })
})

describe('FileInput', () => {
  const props = { description: 'Select your file', extensions: '.zip', locale: 'en', resolve: noop }

  // jsdom applies no CSS, so axe sees the `hidden` <input type="file"> a browser
  // would leave out. The fix is the same either way: a labelled input.
  test.failing('has no axe violations (known gap: file input has no label)', async () => {
    const { container } = render(<FileInput {...props} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  test.failing('file picker is reachable by keyboard (known gap: hidden input opened by a div button)', () => {
    render(<FileInput {...props} />)
    expect(screen.getByRole('button', { name: 'Choose file' }).tabIndex).toBeGreaterThanOrEqual(0)
  })
})
