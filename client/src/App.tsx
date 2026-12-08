import { useState, type FormEvent } from 'react'
import './App.css'

type Language = 'French' | 'Spanish' | 'Japanese'

const languageOptions: {
  value: Language
  flagClass: string
  flagLabel: string
}[] = [
  { value: 'French', flagClass: 'flag-fr', flagLabel: 'French flag' },
  { value: 'Spanish', flagClass: 'flag-es', flagLabel: 'Spanish flag' },
  { value: 'Japanese', flagClass: 'flag-jp', flagLabel: 'Japanese flag' },
]

function App() {
  const [sourceText, setSourceText] = useState('')
  const [language, setLanguage] = useState<Language>('French')
  const [errorMessage, setErrorMessage] = useState('')
  const [translationResult, setTranslationResult] = useState<{
    originalText: string
    language: Language
  } | null>(null)

  function handleTranslate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedText = sourceText.trim()

    if (!trimmedText) {
      setErrorMessage('Please enter text to translate.')
      return
    }

    setTranslationResult({ originalText: trimmedText, language })
  }

  function handleStartOver() {
    setSourceText('')
    setLanguage('French')
    setErrorMessage('')
    setTranslationResult(null)
  }

  return (
    <main className="app-shell">
      <header className="brand-header">
        <div className="brand-lockup">
          <span className="brand-mascot" aria-hidden="true">
            🦜
          </span>
          <div>
            <h1>PollyGlot</h1>
            <p>Perfect Translation Every Time</p>
          </div>
        </div>
      </header>

      {translationResult ? (
        <section
          className="translator-card result-card"
          aria-label="Translation result"
          aria-live="polite"
        >
          <div className="result-section">
            <h2>
              Original text <span aria-hidden="true">👇</span>
            </h2>
            <p className="result-value">{translationResult.originalText}</p>
          </div>

          <div className="result-section">
            <h2>
              Your translation <span aria-hidden="true">👇</span>
            </h2>
            <p className="result-value translation-placeholder">
              Your {translationResult.language} translation will appear here
              once translation is connected.
            </p>
          </div>

          <button
            className="translate-button"
            type="button"
            onClick={handleStartOver}
          >
            Start Over
          </button>
        </section>
      ) : (
        <form
          className="translator-card"
          aria-label="Translate text"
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

          <fieldset className="language-options">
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

          <button className="translate-button" type="submit">
            Translate
          </button>
        </form>
      )}
    </main>
  )
}

export default App
