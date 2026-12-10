/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react'
import { axe } from '../../test_support/axe'
import { RadioInput, PropsUIPromptRadioInput } from './radio_input'

const prompt: PropsUIPromptRadioInput = {
  __type__: 'PropsUIPromptRadioInput',
  title: { translations: { en: 'Which profile is yours?', nl: 'Welk profiel is van u?' } },
  description: { translations: { en: '', nl: '' } },
  items: [{ id: 0, value: 'Anna' }, { id: 1, value: 'Ben' }]
}

describe('RadioInput', () => {
  test('has no axe violations', async () => {
    const { container } = render(<RadioInput {...prompt} locale='en' />)
    expect(await axe(container)).toHaveNoViolations()
  })

  test('is a group of native radio buttons named after the title', () => {
    render(<RadioInput {...prompt} locale='nl' />)
    const group = screen.getByRole('group', { name: 'Welk profiel is van u?' })
    expect(group).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(2)
    expect(screen.getByRole('radio', { name: 'Anna' })).toBeTruthy()
  })

  test('sends the chosen value, and only once one is chosen', () => {
    const resolve = jest.fn()
    render(<RadioInput {...prompt} locale='en' resolve={resolve} />)
    const next = screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement
    expect(next.disabled).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: 'Ben' }))
    expect(next.disabled).toBe(false)
    fireEvent.click(next)
    expect(resolve).toHaveBeenCalledWith({ __type__: 'PayloadString', value: 'Ben' })
  })
})
