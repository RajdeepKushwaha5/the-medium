import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ChoiceGroup, StepPicker, StepSlider, SwitchRow, type ChoiceOption } from './controls.tsx'
const OPTIONS: ChoiceOption<'a' | 'b' | 'c'>[] = [
  { value: 'a', label: 'Alpha', hint: 'First.' },
  { value: 'b', label: 'Beta', hint: 'Second.' },
  { value: 'c', label: 'Gamma' },
]
function Group({ start = 'a' as 'a' | 'b' | 'c' }) {
  const [value, setValue] = useState(start)
  return <ChoiceGroup label="Letters" value={value} options={OPTIONS} onChange={setValue} />
}
describe('SwitchRow (R16.3)', () => {
  it('is a switch with aria-checked and says On or Off in words', () => {
    const { rerender } = render(<SwitchRow label="Chime" checked={false} onChange={vi.fn()} />)
    const sw = screen.getByRole('switch', { name: /Chime/ })
    expect(sw.getAttribute('aria-checked')).toBe('false')
    expect(sw.textContent).toContain('Off')
    rerender(<SwitchRow label="Chime" checked onChange={vi.fn()} />)
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('switch').textContent).toContain('On')
  })
  it('toggles with a click, with Space and with Enter', async () => {
    const onChange = vi.fn()
    render(<SwitchRow label="Chime" checked={false} onChange={onChange} />)
    const sw = screen.getByRole('switch')
    fireEvent.click(sw)
    expect(onChange).toHaveBeenLastCalledWith(true)
    const user = userEvent.setup()
    sw.focus()
    await user.keyboard(' ')
    expect(onChange).toHaveBeenCalledTimes(2)
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledTimes(3)
  })
  it('is at least 120 px tall by its class', () => {
    render(<SwitchRow label="Chime" checked={false} onChange={vi.fn()} />)
    expect(screen.getByRole('switch').className).toContain('min-h-[120px]')
  })
})
describe('StepSlider (R16.3, R16.4)', () => {
  const format = (v: number): string => `${v.toFixed(1)} s`
  function Slider({ start = 1 }) {
    const [v, setV] = useState(start)
    return <StepSlider label="Dwell time" value={v} min={0.5} max={3} step={0.1} onChange={setV} format={format} />
  }
  it('steps by the given amount with - and +, and shows the value in words', () => {
    render(<Slider />)
    expect(screen.getByText('1.0 s')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'More: Dwell time' }))
    expect(screen.getByText('1.1 s')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Less: Dwell time' }))
    fireEvent.click(screen.getByRole('button', { name: 'Less: Dwell time' }))
    expect(screen.getByText('0.9 s')).toBeTruthy()
  })
  it('clamps at both ends and turns the button off there', () => {
    render(<Slider start={0.5} />)
    expect((screen.getByRole('button', { name: 'Less: Dwell time' }) as HTMLButtonElement).disabled).toBe(true)
    cleanupAndRender(<Slider start={3} />)
    expect((screen.getByRole('button', { name: 'More: Dwell time' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('does not drift: ten steps of 0.1 from 1.0 give exactly 2.0', () => {
    render(<Slider />)
    for (let i = 0; i < 10; i += 1) fireEvent.click(screen.getByRole('button', { name: 'More: Dwell time' }))
    expect(screen.getByText('2.0 s')).toBeTruthy()
  })
  it('follows the native range, and says the value in words to assistive technology', () => {
    render(<Slider />)
    const range = screen.getByRole('slider', { name: 'Dwell time' }) as HTMLInputElement
    fireEvent.change(range, { target: { value: '2.4' } })
    expect(screen.getByText('2.4 s')).toBeTruthy()
    expect(range.getAttribute('aria-valuetext')).toBe('2.4 s')
  })
  it('has 120 by 120 step buttons', () => {
    render(<Slider />)
    for (const name of ['Less: Dwell time', 'More: Dwell time']) {
      expect(screen.getByRole('button', { name }).className).toContain('min-h-[120px]')
      expect(screen.getByRole('button', { name }).className).toContain('min-w-[120px]')
    }
  })
})
function cleanupAndRender(ui: React.JSX.Element): void {
  document.body.innerHTML = ''
  render(ui)
}
describe('ChoiceGroup (R16.3)', () => {
  it('has radio semantics and says Selected on the chosen card only', () => {
    render(<Group start="b" />)
    expect(screen.getByRole('radiogroup', { name: 'Letters' })).toBeTruthy()
    const radios = screen.getAllByRole('radio')
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    expect(screen.getAllByText('Selected')).toHaveLength(1)
    expect(radios[1]?.textContent).toContain('Selected')
  })
  it('puts only the selected card in the tab order', () => {
    render(<Group start="b" />)
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
  })
  it('moves the selection with the arrow keys, wrapping at the ends, and moves focus with it', async () => {
    render(<Group />)
    const user = userEvent.setup()
    screen.getByRole('radio', { name: /Alpha/ }).focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('radio', { name: /Beta/ }).getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: /Beta/ }))
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByRole('radio', { name: /Alpha/ }).getAttribute('aria-checked')).toBe('true')
    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('radio', { name: /Gamma/ }).getAttribute('aria-checked')).toBe('true')
  })
  it('chooses a card with a click, and with Space', async () => {
    render(<Group />)
    fireEvent.click(screen.getByRole('radio', { name: /Gamma/ }))
    expect(screen.getByRole('radio', { name: /Gamma/ }).getAttribute('aria-checked')).toBe('true')
    const user = userEvent.setup()
    screen.getByRole('radio', { name: /Beta/ }).focus()
    await user.keyboard(' ')
    expect(screen.getByRole('radio', { name: /Beta/ }).getAttribute('aria-checked')).toBe('true')
  })
  it('makes every card at least 120 px tall by its class', () => {
    render(<Group />)
    for (const r of screen.getAllByRole('radio')) expect(r.className).toContain('min-h-[120px]')
  })
})
describe('StepPicker (R16.3)', () => {
  const items = [
    { id: 'one', label: 'Voice one' },
    { id: 'two', label: 'Voice two' },
  ]
  function Picker() {
    const [v, setV] = useState('one')
    return <StepPicker label="Voice" items={items} value={v} onChange={setV} emptyMessage="No voices." />
  }
  it('shows the current name and wraps at the ends', () => {
    render(<Picker />)
    expect(screen.getByText('Voice one')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByText('Voice two')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Voice one')).toBeTruthy()
  })
  it('shows the message, and no buttons, when the list is empty', () => {
    render(<StepPicker label="Voice" items={[]} value="" onChange={vi.fn()} emptyMessage="No voice for this language." />)
    expect(screen.getByText('No voice for this language.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
