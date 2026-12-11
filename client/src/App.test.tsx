import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

describe('translator start screen', () => {
  it('shows the app title and selects Afrikaans by default', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'PollyGlot' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Afrikaans/ })).toBeChecked()
  })

  it('continues to show a translated message after a successful request', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ translatedText: 'Hoe gaan dit?' }),
      }),
    )
    render(<App />)

    await user.type(screen.getByRole('textbox'), 'How are you?')
    await user.click(screen.getByRole('button', { name: 'Translate' }))

    expect(await screen.findByText('How are you?')).toBeInTheDocument()
    expect(screen.getByText('Hoe gaan dit?')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Start Over' }),
    ).toBeInTheDocument()
  })
})
