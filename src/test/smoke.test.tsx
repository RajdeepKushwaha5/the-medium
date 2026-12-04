import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

describe('test infrastructure', () => {
  it('renders a button and finds it by role', async () => {
    const onClick = vi.fn()
    render(<button type="button" onClick={onClick}>Press</button>)
    const button = screen.getByRole('button', { name: 'Press' })
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('cleans up between tests', () => {
    expect(screen.queryByRole('button')).toBeNull()
  })
})
