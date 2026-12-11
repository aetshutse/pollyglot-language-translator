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
    expect(screen.getByRole('textbox', { name: 'Your next message' }))
      .toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Start Over' }),
    ).toBeInTheDocument()
  })

  it('appends follow-up translations in the originally selected language', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ translatedText: 'Buenos días' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ translatedText: '¿Qué tal estuvo tu día?' }),
      })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(screen.getByRole('radio', { name: /Spanish/ }))
    await user.type(screen.getByRole('textbox'), 'Good morning')
    await user.click(screen.getByRole('button', { name: 'Translate' }))

    expect(await screen.findByText('Buenos días')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await user.type(
      screen.getByRole('textbox', { name: 'Your next message' }),
      'How was your day?',
    )
    await user.click(screen.getByRole('button', { name: 'Translate' }))

    expect(
      await screen.findByText('¿Qué tal estuvo tu día?'),
    ).toBeInTheDocument()
    expect(screen.getByText('Good morning')).toBeInTheDocument()
    expect(screen.getByText('Buenos días')).toBeInTheDocument()
    expect(screen.getByText('How was your day?')).toBeInTheDocument()
    expect(screen.getByText('Translating to Spanish')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Your next message' }))
      .toHaveValue('')
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/translate',
      expect.objectContaining({
        body: expect.stringContaining('"targetLanguage":"Spanish"'),
      }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/translate',
      expect.objectContaining({
        body: expect.stringContaining('"targetLanguage":"Spanish"'),
      }),
    )
  })
})
