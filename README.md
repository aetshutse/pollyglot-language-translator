# PollyGlot Language Translator

## Requirements

- Node.js `^20.19.0 || >=22.12.0` (required by Vite 8).

## Local development

1. Install the root dependencies with `npm install`.
2. Install the client dependencies with `npm --prefix client install`.
3. Copy `.env.example` to `.env` and add your Groq API key to `AI_KEY`.
4. Run `npm run dev` to start the Vite client and Express API.

The client runs on port `5173` and proxies `/api` requests to the API on port
`3001`. Keep `.env` private; it is ignored by Git. Never put the provider key in
the client code.

## Translation API

`POST /api/translate` accepts:

```json
{
  "sourceText": "How are you?",
  "targetLanguage": "French"
}
```

Successful requests return `{ "translatedText": "..." }`. The server validates
the input, limits requests to 10 per 15 minutes, and sends the translation
request to the configured OpenAI-compatible provider. Model, endpoint, and
credentials are configured with `AI_MODEL`, `AI_URL`, and `AI_KEY`.

Supported target languages are Afrikaans, Spanish, and French.
