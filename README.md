# PollyGlot Language Translator

<p align="center">
  <img
    src="client/src/assets/pollyglot-demo-cropped.gif"
    alt="PollyGlot translation app demo"
    width="100%"
  />
</p>

PollyGlot is an AI-powered text translator built with React, TypeScript, Vite,
Express, and Node.js. It supports Afrikaans, Spanish, and French through an
OpenAI-compatible translation API. Translation quality can vary, so verify
important translations with a fluent speaker.

For the architecture, request flow, dependency setup, tests, and GitHub Actions
workflow, see the [Project Guide](docs/project-guide.md).

## Requirements

- Node.js `^20.19.0 || >=22.12.0` (required by Vite 8).

## Local development

1. Install the root dependencies with `npm ci`.
2. Install the client dependencies with `npm --prefix client ci`.
3. Copy `.env.example` to `.env` and add your Groq API key to `AI_KEY`.
4. Run `npm run dev` to start the Vite client and Express API.

The client runs on port `5173` and proxies `/api` requests to the API on port
`3001`. Keep `.env` private; it is ignored by Git. Never put the provider key in
the client code.

## Project checks

Run these commands from the repository root:

- `npm run build` type-checks and builds the client.
- `npm run lint` runs ESLint on the client.
- `npm test` runs the API tests with a local mock provider; it does not make
  live translation requests or require an API key.
- `npm --prefix client test` runs the client UI tests with mocked API requests;
  it does not make live translation requests or require an API key.

## Limitations and future improvements

- Conversations live only in browser memory and are lost when the page reloads.
- Each message is translated independently; earlier turns are not sent as
  context, so this is a translation thread rather than context-aware chat.
- Conversation state and UI behavior currently live together in `App.tsx`;
  splitting them into smaller components and hooks would help as the app grows.
- The API allows 10 requests per 15 minutes using an in-memory rate limiter.
  A production multi-instance deployment would need shared rate-limit storage
  and limits suited to its users.

## Translation API

`POST /api/translate` accepts:

```json
{
  "sourceText": "How are you?",
  "targetLanguage": "French"
}
```

Successful requests return `{ "translatedText": "..." }`. The server validates
the input, limits request bodies to 10 KB and requests to 10 per 15 minutes,
then sends the translation request to the configured OpenAI-compatible
provider. Model, endpoint, and credentials are configured with `AI_MODEL`,
`AI_URL`, and `AI_KEY`.

Supported target languages are Afrikaans, Spanish, and French.
