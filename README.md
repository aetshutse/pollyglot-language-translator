# PollyGlot Language Translator

PollyGlot is a full-stack AI text translator built with React, TypeScript, Vite, Express, and Node.js. It translates user messages into Afrikaans, Spanish, or French through a server-side OpenAI-compatible API without exposing provider credentials to the browser.

**[Demo](./docs/assets/pollyglot-demo.gif)** · **[Project Guide](./docs/project-guide.md)**

<p align="center">
  <img src="./docs/assets/pollyglot-demo.gif" alt="PollyGlot Language Translator demo" width="800" />
</p>

## Key Features

- **Target language selection:** Choose Afrikaans (standard South African Afrikaans), Spanish, or French before starting a conversation; the selected language stays fixed for that thread.
- **Conversation thread & retry handling:** Displays sent messages and translations in an in-memory thread, supports Enter to send (`Shift+Enter` for a newline), allows retrying failed translations in place without duplicating turns, and confirms before clearing a conversation.
- **Server-side AI proxy:** Keeps `AI_KEY` on the Express server and calls any OpenAI-compatible chat-completions endpoint (`AI_URL`, `AI_MODEL`) via the OpenAI Node SDK.
- **Request validation & rate limiting:** Rejects blank text and unsupported languages (`400`), caps JSON request bodies at `10 KB` (`413`), and limits clients to `10` requests per `15` minutes (`429`).
- **Accessible controls:** Uses native radio inputs inside a `fieldset`, keyboard-accessible buttons, and `aria-live` status/alert announcements for pending, completed, and failed translations.

## Architecture & Tech Stack

In local development, the Vite dev server (`127.0.0.1:5173`) serves the React client and proxies `/api` requests to the Express API (`localhost:3001`). Separating the Express backend from the React client keeps `AI_KEY` out of browser bundles and enforces input validation, payload limits, and rate limiting before calling the external model provider.

- **Frontend / UI:** React 19, TypeScript, Vite 8, CSS
- **Backend / Core:** Node.js, Express 5, `express-rate-limit`, `dotenv`, OpenAI Node SDK
- **Storage:** None (conversations are held in React memory for the active page session)
- **Integrations & CI:** Groq OpenAI-compatible API (configurable via `AI_URL` / `AI_MODEL`), GitHub Actions

## Getting Started

### Prerequisites

- **Node.js** `^20.19.0 || >=22.12.0` (required by Vite 8)

### Local Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/aetshutse/pollyglot-language-translator.git
   cd pollyglot-language-translator
   ```
2. Install root and client dependencies (the repo has two separate `package.json` projects):
   ```bash
   npm ci
   npm --prefix client ci
   ```
3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   - `AI_KEY`: API key for your Groq or OpenAI-compatible provider
   - `AI_URL`: OpenAI-compatible API base URL (defaults to `https://api.groq.com/openai/v1` in `.env.example`)
   - `AI_MODEL`: Model identifier sent to the provider (defaults to `openai/gpt-oss-20b` in `.env.example`)
   - `PORT`: Express API port (defaults to `3001`, matching the Vite `/api` proxy target)
4. Run locally:
   ```bash
   npm run dev
   ```
   Open `http://127.0.0.1:5173` in your browser. Vite proxies `/api` requests to the Express server on port `3001`.

## API Overview

| Method | Endpoint | Purpose | Limits / Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/translate` | Validates input and returns `{ "translatedText": "..." }` | `10 KB` max JSON body; `10` requests per `15` min per IP |

Example request and response:

```json
// POST /api/translate
{
  "sourceText": "How are you?",
  "targetLanguage": "French"
}

// 200 OK
{
  "translatedText": "Comment allez-vous ?"
}
```

Supported `targetLanguage` values are `Afrikaans`, `Spanish`, and `French`.

## Checks & Testing

Run these commands from the repository root (all tests use mocks and do not require a live API key):

- `node --check server.js` — checks server syntax.
- `npm test` — runs API integration tests (`node --test`) against a local mock OpenAI-compatible server.
- `npm --prefix client test` — runs React UI tests (Vitest + React Testing Library) with mocked `fetch` requests.
- `npm run lint` — runs ESLint on `client/`.
- `npm run build` — runs `tsc -b && vite build` to type-check and build `client/dist/`.

GitHub Actions ([ci.yml](./.github/workflows/ci.yml)) runs all of these checks on pushes and pull requests targeting `main` using Node.js 22.

## Limitations & Future Improvements

- **Ephemeral history:** Conversations live only in browser memory and are lost on page reload or when starting a new conversation.
- **No cross-turn context:** Each message is translated independently without sending prior turns to the model.
- **In-memory rate limiting:** `express-rate-limit` uses its default in-memory store, which resets on server restart and does not share state across multiple instances.
- **No production static serving:** `npm start` starts only the Express API on `PORT`; it does not serve the built `client/dist/` bundle.
- **Single-component state:** Conversation state and UI rendering currently live together in `client/src/App.tsx` and could be split into smaller components and hooks as features grow.

## License

This repository does not currently include a license file.
