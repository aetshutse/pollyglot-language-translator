import './App.css'

function App() {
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

      <section className="translator-card" aria-labelledby="translator-title">
        <div className="form-section">
          <h2 id="translator-title">
            Text to translate <span aria-hidden="true">👇</span>
          </h2>
          <textarea
            className="translation-input"
            aria-labelledby="translator-title"
            placeholder="How are you?"
            rows={3}
          />
        </div>

        <fieldset className="language-options">
          <legend>
            Select language <span aria-hidden="true">👇</span>
          </legend>
          <label className="language-option">
            <input type="radio" name="language" value="French" defaultChecked />
            <span>French</span>
            <span className="language-flag flag-fr" role="img" aria-label="French flag" />
          </label>
          <label className="language-option">
            <input type="radio" name="language" value="Spanish" />
            <span>Spanish</span>
            <span className="language-flag flag-es" role="img" aria-label="Spanish flag" />
          </label>
          <label className="language-option">
            <input type="radio" name="language" value="Japanese" />
            <span>Japanese</span>
            <span className="language-flag flag-jp" role="img" aria-label="Japanese flag" />
          </label>
        </fieldset>

        <button className="translate-button" type="button">
          Translate
        </button>
      </section>
    </main>
  )
}

export default App
