import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import './App.css'

type Language = 'Afrikaans' | 'Spanish' | 'French'

type TranslationMessage = {
  originalText: string
  status: 'pending' | 'failed' | 'complete'
  translatedText?: string
  errorMessage?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

const languageOptions: {
  value: Language
  flagClass: string
  flagLabel: string
}[] = [
  {
    value: 'Afrikaans',
    flagClass: 'flag-za',
    flagLabel: 'South African flag',
  },
  { value: 'Spanish', flagClass: 'flag-es', flagLabel: 'Spanish flag' },
  { value: 'French', flagClass: 'flag-fr', flagLabel: 'French flag' },
]

function App() {
  const [sourceText, setSourceText] = useState('')
  const [language, setLanguage] = useState<Language>('Afrikaans')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [messages, setMessages] = useState<TranslationMessage[]>([])
  const requestInFlight = useRef(false)
  const conversationScrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const conversation = conversationScrollRef.current
    if (conversation) conversation.scrollTop = conversation.scrollHeight
  }, [messages])

  const latestMessage = messages[messages.length - 1]
  const translationAnnouncement =
    latestMessage?.status === 'complete' && latestMessage.translatedText
      ? `Translation ready: ${latestMessage.translatedText}`
      : ''

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    ) {
      return
    }

    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  function updateMessage(index: number, updatedMessage: TranslationMessage) {
    setMessages((currentMessages) =>
      currentMessages.map((message, messageIndex) =>
        messageIndex === index ? updatedMessage : message,
      ),
    )
  }

  async function translateMessage(messageIndex: number, originalText: string) {
    if (requestInFlight.current) return
    requestInFlight.current = true
    setErrorMessage('')
    setIsLoading(true)
    updateMessage(messageIndex, { originalText, status: 'pending' })

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText: originalText,
          targetLanguage: language,
        }),
      })
      const payload: unknown = await response.json()

      if (!response.ok) {
        const message =
          isRecord(payload) &&
          typeof payload.message === 'string' &&
          payload.message.trim()
            ? payload.message
            : 'The translation request failed. Please try again.'
        updateMessage(messageIndex, {
          originalText,
          status: 'failed',
          errorMessage: message,
        })
        return
      }

      if (
        !isRecord(payload) ||
        typeof payload.translatedText !== 'string' ||
        payload.translatedText.trim() === ''
      ) {
        updateMessage(messageIndex, {
          originalText,
          status: 'failed',
          errorMessage:
            'The translation service returned an unexpected response.',
        })
        return
      }

      updateMessage(messageIndex, {
        originalText,
        status: 'complete',
        translatedText: payload.translatedText.trim(),
      })
    } catch (error) {
      console.error('Translation request failed:', error)
      updateMessage(messageIndex, {
        originalText,
        status: 'failed',
        errorMessage: 'Could not reach the translation service. Please try again.',
      })
    } finally {
      requestInFlight.current = false
      setIsLoading(false)
    }
  }

  async function handleTranslate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (requestInFlight.current) return

    const trimmedText = sourceText.trim()

    if (!trimmedText) {
      setErrorMessage('Please enter text to translate.')
      return
    }

    setErrorMessage('')
    setSourceText('')
    const messageIndex = messages.length
    setMessages((currentMessages) => [
      ...currentMessages,
      { originalText: trimmedText, status: 'pending' },
    ])
    await translateMessage(messageIndex, trimmedText)
  }

  async function handleRetryTranslation(
    messageIndex: number,
    originalText: string,
  ) {
    await translateMessage(messageIndex, originalText)
  }

  function handleNewConversation() {
    if (
      messages.length > 0 &&
      !window.confirm(
        'Start a new conversation? The current conversation will be cleared.',
      )
    ) {
      return
    }

    setSourceText('')
    setLanguage('Afrikaans')
    setErrorMessage('')
    setMessages([])
  }

  return (
    <main className="app-shell">
      <header className="brand-header">
        <div className="brand-lockup">
          <img
            className="brand-mascot"
            src="/parrot-mark.svg"
            alt=""
            aria-hidden="true"
          />
          <div>
            <h1>PollyGlot</h1>
            <p>AI Translation Assistant</p>
          </div>
        </div>
      </header>

      {messages.length > 0 ? (
        <section
          className="translator-card result-card conversation-card"
          aria-label="Translation conversation"
        >
          <p className="conversation-language">Translating to {language}</p>
          <p
            className="visually-hidden"
            aria-live="polite"
            aria-atomic="true"
          >
            {translationAnnouncement}
          </p>

          <div className="conversation-messages" ref={conversationScrollRef}>
            {messages.map((message, index) => (
              <div className="conversation-turn" key={index}>
                <div className="conversation-message user-message">
                  <h2>You</h2>
                  <p className="result-value">{message.originalText}</p>
                </div>

                {message.status === 'complete' && (
                  <div className="conversation-message translator-message">
                    <h2>Your translation</h2>
                    <p className="result-value">{message.translatedText}</p>
                  </div>
                )}
                {message.status === 'pending' && (
                  <div
                    className="conversation-message translator-message pending-translation"
                    role="status"
                  >
                    <h2>Your translation</h2>
                    <p className="result-value">Translating...</p>
                  </div>
                )}
                {message.status === 'failed' && (
                  <div className="conversation-message translator-message failed-translation">
                    <h2>Your translation</h2>
                    <p className="form-error" role="alert">
                      {message.errorMessage}
                    </p>
                    <button
                      className="translate-button"
                      type="button"
                      disabled={isLoading}
                      onClick={() =>
                        void handleRetryTranslation(index, message.originalText)
                      }
                    >
                      Retry translation
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            className="conversation-composer"
            aria-label={`Continue translation in ${language}`}
            aria-busy={isLoading}
            onSubmit={handleTranslate}
          >
            <div className="form-section">
              <h2 id="conversation-composer-title">Your next message</h2>
              <textarea
                className="translation-input"
                aria-labelledby="conversation-composer-title"
                aria-describedby={
                  errorMessage ? 'translation-error' : undefined
                }
                aria-invalid={Boolean(errorMessage)}
                placeholder="Type another message..."
                rows={3}
                value={sourceText}
                disabled={isLoading}
                onKeyDown={handleComposerKeyDown}
                onChange={(event) => {
                  setSourceText(event.target.value)
                  setErrorMessage('')
                }}
              />
              {errorMessage && (
                <p className="form-error" id="translation-error" role="alert">
                  {errorMessage}
                </p>
              )}
            </div>

            <button
              className="translate-button"
              type="submit"
              disabled={isLoading}
              aria-label={
                isLoading
                  ? `Translating to ${language}`
                  : `Translate to ${language}`
              }
            >
              {isLoading ? 'Translating...' : 'Translate'}
            </button>
          </form>

          <button
            className="translate-button"
            type="button"
            onClick={handleNewConversation}
            disabled={isLoading}
          >
            New conversation
          </button>
        </section>
      ) : (
        <form
          className="translator-card"
          aria-label="Translate text"
          aria-busy={isLoading}
          onSubmit={handleTranslate}
        >
          <div className="form-section">
            <h2 id="translator-title">
              Text to translate <span aria-hidden="true">👇</span>
            </h2>
            <textarea
              className="translation-input"
              aria-labelledby="translator-title"
              aria-describedby={errorMessage ? 'translation-error' : undefined}
              aria-invalid={Boolean(errorMessage)}
              placeholder="How are you?"
              rows={3}
              value={sourceText}
              disabled={isLoading}
              onKeyDown={handleComposerKeyDown}
              onChange={(event) => {
                setSourceText(event.target.value)
                setErrorMessage('')
              }}
            />
            {errorMessage && (
              <p className="form-error" id="translation-error" role="alert">
                {errorMessage}
              </p>
            )}
          </div>

          <fieldset className="language-options" disabled={isLoading}>
            <legend>
              Select language <span aria-hidden="true">👇</span>
            </legend>
            {languageOptions.map((option) => (
              <label className="language-option" key={option.value}>
                <input
                  type="radio"
                  name="language"
                  value={option.value}
                  checked={language === option.value}
                  onChange={() => setLanguage(option.value)}
                />
                <span>{option.value}</span>
                <span
                  className={`language-flag ${option.flagClass}`}
                  role="img"
                  aria-label={option.flagLabel}
                />
              </label>
            ))}
          </fieldset>

          <button
            className="translate-button"
            type="submit"
            disabled={isLoading}
            aria-label={
              isLoading
                ? `Translating to ${language}`
                : `Translate to ${language}`
            }
          >
            {isLoading ? 'Translating...' : 'Translate'}
          </button>
        </form>
      )}
    </main>
  )
}

export default App
