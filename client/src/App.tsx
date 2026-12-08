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
        <h2 id="translator-title">
          Text to translate <span aria-hidden="true">👇</span>
        </h2>
      </section>
    </main>
  )
}

export default App
