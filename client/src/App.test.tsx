import { fireEvent, render, screen } from '@testing-library/react'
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
    await user.click(screen.getByRole('button', { name: /^Translate to / }))

    expect(await screen.findByText('How are you?')).toBeInTheDocument()
    expect(screen.getByText('Hoe gaan dit?')).toBeInTheDocument()
    expect(screen.getByText('Translation ready: Hoe gaan dit?')).toHaveClass(
      'visually-hidden',
    )
    expect(screen.getByRole('textbox', { name: 'Your next message' }))
      .toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'New conversation' }),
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
    await user.click(screen.getByRole('button', { name: /^Translate to / }))

    expect(await screen.findByText('Buenos días')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await user.type(
      screen.getByRole('textbox', { name: 'Your next message' }),
      'How was your day?',
    )
    await user.click(screen.getByRole('button', { name: /^Translate to / }))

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

  it('shows a pending reply and ignores overlapping submissions', async () => {
    const user = userEvent.setup()
    type TranslationResponse = {
      ok: boolean
      json: () => Promise<{ translatedText: string }>
    }
    let resolvePendingResponse!: (response: TranslationResponse) => void
    const pendingResponse = new Promise<TranslationResponse>((resolve) => {
      resolvePendingResponse = resolve
    })
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ translatedText: 'Hallo' }),
      })
      .mockReturnValueOnce(pendingResponse)
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.type(screen.getByRole('textbox'), 'Hello')
    await user.click(screen.getByRole('button', { name: /^Translate to / }))
    expect(await screen.findByText('Hallo')).toBeInTheDocument()

    await user.type(
      screen.getByRole('textbox', { name: 'Your next message' }),
      'Are you ready?',
    )
    await user.click(screen.getByRole('button', { name: /^Translate to / }))

    expect(await screen.findByRole('status')).toHaveTextContent('Translating...')
    const conversationForm = screen.getByRole('form', {
      name: 'Continue translation in Afrikaans',
    })
    expect(conversationForm).toHaveAttribute('aria-busy', 'true')
    expect(
      screen.getByRole('button', { name: 'New conversation' }),
    ).toBeDisabled()

    fireEvent.submit(conversationForm)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    resolvePendingResponse({
      ok: true,
      json: async () => ({ translatedText: 'Is jy gereed?' }),
    })

    expect(await screen.findByText('Is jy gereed?')).toBeInTheDocument()
    expect(conversationForm).toHaveAttribute('aria-busy', 'false')
  })

  it('shows a pending reply for the first translation request', async () => {
    const user = userEvent.setup()
    let resolvePendingResponse!: (response: {
      ok: boolean
      json: () => Promise<{ translatedText: string }>
    }) => void
    const pendingResponse = new Promise<{
      ok: boolean
      json: () => Promise<{ translatedText: string }>
    }>((resolve) => {
      resolvePendingResponse = resolve
    })
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(pendingResponse))
    render(<App />)

    await user.type(screen.getByRole('textbox'), 'Hello')
    await user.click(screen.getByRole('button', { name: /^Translate to / }))

    expect(await screen.findByRole('status')).toHaveTextContent('Translating...')
    expect(
      screen.getByRole('button', { name: /^Translating to / }),
    ).toBeDisabled()

    resolvePendingResponse({
      ok: true,
      json: async () => ({ translatedText: 'Hallo' }),
    })

    expect(await screen.findByText('Hallo')).toBeInTheDocument()
  })

  it('keeps a failed message visible and retries it without duplicating it', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          message: 'The translation service could not complete the request.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ translatedText: 'Hola' }),
      })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(screen.getByRole('radio', { name: /Spanish/ }))
    await user.type(screen.getByRole('textbox'), 'Hello')
    await user.click(screen.getByRole('button', { name: /^Translate to / }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The translation service could not complete the request.',
    )
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry translation' }))

    expect(await screen.findByText('Hola')).toBeInTheDocument()
    expect(screen.getAllByText('Hello')).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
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

  it('lets the user retry after a network failure', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ translatedText: 'Salut' }),
      })
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.type(screen.getByRole('textbox'), 'Hello')
    await user.click(screen.getByRole('button', { name: /^Translate to / }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not reach the translation service. Please try again.',
    )
    expect(screen.getByText('Hello')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry translation' }))

    expect(await screen.findByText('Salut')).toBeInTheDocument()
    expect(screen.getAllByText('Hello')).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(consoleError).toHaveBeenCalledOnce()
  })

  it('confirms before clearing a conversation and resets its language', async () => {
    const user = userEvent.setup()
    const confirmMock = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    vi.stubGlobal('confirm', confirmMock)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ translatedText: 'Hola' }),
      }),
    )
    render(<App />)

    await user.click(screen.getByRole('radio', { name: /Spanish/ }))
    await user.type(screen.getByRole('textbox'), 'Hello')
    await user.click(screen.getByRole('button', { name: /^Translate to / }))
    expect(await screen.findByText('Hola')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'New conversation' }))
    expect(screen.getByText('Hola')).toBeInTheDocument()
    expect(confirmMock).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'New conversation' }))
    expect(screen.queryByText('Hola')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Afrikaans/ })).toBeChecked()
    expect(screen.getByRole('form', { name: 'Translate text' })).toBeInTheDocument()
    expect(confirmMock).toHaveBeenCalledTimes(2)
    expect(confirmMock).toHaveBeenNthCalledWith(
      1,
      'Start a new conversation? The current conversation will be cleared.',
    )
  })

  it('sends on Enter and inserts a newline on Shift+Enter', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ translatedText: 'Buenos días' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ translatedText: '¿Cómo estás?' }),
      })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    const initialInput = screen.getByRole('textbox')
    await user.type(initialInput, 'Good')
    await user.keyboard('{Shift>}{Enter}{/Shift}')
    await user.type(initialInput, 'morning')
    expect(initialInput).toHaveValue('Good\nmorning')
    await user.keyboard('{Enter}')

    expect(await screen.findByText('Buenos días')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/translate',
      expect.objectContaining({
        body: expect.stringContaining('"sourceText":"Good\\nmorning"'),
      }),
    )

    const followUpInput = screen.getByRole('textbox', {
      name: 'Your next message',
    })
    await user.type(followUpInput, 'How are you?')
    await user.keyboard('{Enter}')

    expect(await screen.findByText('¿Cómo estás?')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
