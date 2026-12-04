import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { TypeDialog } from './TypeDialog.tsx'

function Opener({ onSubmit = vi.fn() }: { onSubmit?: (text: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open the dialog</button>
      <TypeDialog open={open} onSubmit={onSubmit} onClose={() => setOpen(false)} />
    </>
  )
}

describe('TypeDialog (R8.5)', () => {
  it('renders nothing while closed', () => {
    render(<TypeDialog open={false} onSubmit={vi.fn()} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is a named modal dialog with a text field that has focus', () => {
    render(<TypeDialog open onSubmit={vi.fn()} onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: 'Type what they said' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('textbox'))
  })

  it('sends the trimmed text on Enter and closes', async () => {
    const onSubmit = vi.fn()
    const onClose = vi.fn()
    render(<TypeDialog open onSubmit={onSubmit} onClose={onClose} />)
    await userEvent.type(screen.getByRole('textbox'), '  Do you want tea?  {Enter}')
    expect(onSubmit).toHaveBeenCalledWith('Do you want tea?')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores an empty submit and stays open', async () => {
    const onSubmit = vi.fn()
    const onClose = vi.fn()
    render(<TypeDialog open onSubmit={onSubmit} onClose={onClose} />)
    await userEvent.type(screen.getByRole('textbox'), '   {Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes on Escape without sending', async () => {
    const onSubmit = vi.fn()
    const onClose = vi.fn()
    render(<TypeDialog open onSubmit={onSubmit} onClose={onClose} />)
    await userEvent.type(screen.getByRole('textbox'), 'half a sentence{Escape}')
    expect(onClose).toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('has two buttons, each 120 px or more, that send and cancel', async () => {
    const onSubmit = vi.fn()
    const onClose = vi.fn()
    render(<TypeDialog open onSubmit={onSubmit} onClose={onClose} />)
    const send = screen.getByRole('button', { name: 'Show replies' })
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    for (const b of [send, cancel]) expect(b.className).toContain('min-h-[120px]')
    fireEvent.click(cancel)
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Tea?' } })
    fireEvent.click(send)
    expect(onSubmit).toHaveBeenCalledWith('Tea?')
  })

  it('keeps Tab inside the dialog (R20)', async () => {
    render(<TypeDialog open onSubmit={vi.fn()} onClose={vi.fn()} />)
    const field = screen.getByRole('textbox')
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    expect(document.activeElement).toBe(field)
    await userEvent.tab()
    await userEvent.tab()
    expect(document.activeElement).toBe(cancel)
    await userEvent.tab()
    expect(document.activeElement).toBe(field)
    await userEvent.tab({ shift: true })
    expect(document.activeElement).toBe(cancel)
  })

  it('gives focus back to the tile that opened it', async () => {
    render(<Opener />)
    const opener = screen.getByRole('button', { name: 'Open the dialog' })
    opener.focus()
    fireEvent.click(opener)
    expect(screen.getByRole('dialog')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('clears the field after it sends, ready for the next sentence', async () => {
    render(<Opener />)
    fireEvent.click(screen.getByRole('button', { name: 'Open the dialog' }))
    await userEvent.type(screen.getByRole('textbox'), 'First{Enter}')
    fireEvent.click(screen.getByRole('button', { name: 'Open the dialog' }))
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
  })
})
