# PollyGlot Project Guide

This guide explains how PollyGlot is put together, how a translation travels
through the app, how to work with the two npm projects, and how to describe the
design in an interview.

## 1. Project at a glance

PollyGlot is an AI-powered translator for Afrikaans, Spanish, and French. The
browser collects a target language and a sequence of messages. A Node.js API
validates each request, calls an OpenAI-compatible language-model service, and
returns the translated text.

The current conversation exists only in React memory for the active page. It
is cleared when the user starts a new conversation or reloads the page; there
are no accounts, database, or persisted conversation history. The provider key
stays on the server and is not sent to the browser.

## 2. System architecture

The diagram shows the **local development** request path. The Vite proxy is a
development convenience; this repository does not currently configure a
production web host or deployment.

```mermaid
flowchart LR
    user(["👤 User"])
    client["React + TypeScript<br/>Vite :5173<br/>in-memory conversation"]
    proxy["Vite development proxy<br/>/api → :3001"]
    api["Express API<br/>Node.js :3001"]
    guard["Input validation<br/>10 KB body limit<br/>10 requests / 15 min"]
    provider["Groq API<br/>OpenAI-compatible endpoint"]
    env["Root .env<br/>AI_KEY · AI_URL · AI_MODEL"]

    user -->|"Choose target and send messages"| client
    client -->|"POST /api/translate per message"| proxy
    proxy -->|"Forward request"| api
    api --> guard
    guard -->|"Translation prompt"| provider
    provider -->|"Completion text"| api
    api -->|"{ translatedText }"| client
    client -->|"Display conversation and composer"| user
    env -.->|"Loaded by server at startup"| api

    classDef actor fill:#e7f5ec,stroke:#25834a,color:#153d25,stroke-width:2px
    classDef frontend fill:#e8f2ff,stroke:#2864b4,color:#17335d,stroke-width:2px
    classDef backend fill:#fff1d6,stroke:#b76e00,color:#4a2c00,stroke-width:2px
    classDef external fill:#f1e9ff,stroke:#7541b8,color:#30145b,stroke-width:2px
    classDef secret fill:#ffe8e8,stroke:#b42318,color:#5b1712,stroke-width:2px

    class user actor
    class client,proxy frontend
    class api,guard backend
    class provider external
    class env secret
```

GitHub renders this Mermaid diagram. The colors distinguish the user, browser
side, server side, external AI provider, and private configuration.

## 3. Technologies and responsibilities

| Area | Technology | Responsibility |
| --- | --- | --- |
| User interface | React and TypeScript | Conversation state, language selection, loading, retry, and message display |
| Styling | CSS | Responsive layout, visual design, and language flags |
| Frontend tooling | Vite | Local development server, `/api` proxy, and production client build |
| API | Node.js and Express | Input validation, request limits, provider calls, and JSON responses |
| AI client | OpenAI Node SDK | Sends chat-completion requests to the configured OpenAI-compatible endpoint |
| API protection | `express-rate-limit` | Limits requests per client IP |
| Configuration | `dotenv` | Loads server-only settings from the root `.env` file |
| API tests | Node built-in test runner | Exercises the API against a local mock provider |
| Client tests | Vitest and React Testing Library | Exercises conversation behavior with mocked API requests |
| Continuous integration | GitHub Actions | Installs dependencies and runs tests, lint, and build checks on pushes and pull requests |

## 4. What happens when someone translates text

1. The user selects Afrikaans, Spanish, or French and enters the first message.
   The selected target language stays fixed for that conversation.
2. `App.tsx` stores the conversation in memory. Blank messages are rejected in
   the browser before a request is sent.
3. On submission, the client appends a pending turn and sends a JSON `POST`
   request to `/api/translate`. It sends the target-language name, not the
   provider key.
4. During local development, Vite forwards `/api` requests to the Express API
   on port `3001`. The browser still makes a same-origin request to Vite.
5. Express parses JSON with a `10 KB` body limit. The translation route applies
   its rate limit and checks that the text is non-empty and that the requested
   target is supported.
6. The server maps the selected language to the instruction sent to the model.
   For Afrikaans, the instruction specifies standard South African Afrikaans.
7. The OpenAI SDK calls the configured provider using `AI_URL`, `AI_MODEL`, and
   the server-only `AI_KEY`.
8. The API returns `{ "translatedText": "..." }`. React displays the result as
   text, rather than inserting model output as HTML, and leaves the composer
   ready for another message in the same language.
9. If a request fails, the original message stays in the conversation with an
   error and a retry action. Retrying updates that turn instead of duplicating
   it.
10. **New conversation** asks for confirmation before clearing the current
    thread and returning to language selection. Reloading the page also clears
    the in-memory conversation.

Press Enter to send a message; Shift+Enter inserts a newline. Pending replies
and completed translations are announced to assistive technology.

The prompt asks the model to translate the supplied content, preserve meaning,
tone, and formatting, and return only the translation. Translation quality
still depends on the model; the app cannot guarantee a perfect or idiomatic
result.

## 5. API contract and errors

### Request

`POST /api/translate`

```json
{
  "sourceText": "How are you?",
  "targetLanguage": "Afrikaans"
}
```

Supported `targetLanguage` values are `Afrikaans`, `Spanish`, and `French`.

### Successful response

```json
{
  "translatedText": "..."
}
```

### Error responses

| Status | Meaning |
| --- | --- |
| `400` | Text is missing/blank or the target language is unsupported |
| `413` | The JSON request body exceeds `10 KB` |
| `429` | The client has exceeded 10 requests per 15 minutes |
| `502` | The provider failed or returned no usable translation |
| `503` | Provider configuration is missing |

Provider error details are logged by the server, while the client receives a
general error message rather than the provider's raw response.

## 6. Frontend design

The frontend lives in `client/`.

- `src/main.tsx` mounts the React application.
- `src/App.tsx` defines the language choices, in-memory conversation, API
  requests, retry behavior, loading state, validation, and new-conversation
  confirmation.
- `src/App.css` styles the translator, conversation bubbles, scrolling
  transcript, and controls.
- `src/index.css` defines global styles and box sizing.
- `public/` contains the favicon, parrot illustration, dotted map, and
  South African flag artwork.

The language choices are native radio inputs inside a `fieldset`, so keyboard
and screen-reader users can select a target language before starting. The
composer and send button have accessible names. Enter sends and Shift+Enter
inserts a newline. Pending replies use a status announcement, completed
translations are announced politely, and failures use an alert. React renders
translation text rather than HTML, so model output is not treated as executable
markup.

## 7. Backend design

The API is implemented in the root `server.js` file.

- `express.json({ limit: '10kb' })` parses JSON and caps request size.
- The translation route uses `express-rate-limit` with a limit of 10 requests
  per 15-minute window.
- A `Map` defines exactly which target languages the API accepts and the
  language instruction used for each.
- The OpenAI SDK is configured with the provider URL and key from environment
  variables.
- The provider call has a 30-second timeout, temperature `0.3`, and a maximum
  of 1024 generated tokens.
- Empty completions and provider failures return a `502` response; the API
  never returns a success-shaped empty translation.

There is no database or persistent state. The rate limiter uses its default
in-memory store, so its counts reset when the server restarts and are not shared
between multiple server instances. That is suitable for this small local/demo
app, but a deployed multi-instance service would need a shared rate-limit store
and proxy-aware client IP configuration.

## 8. Why there are two dependency installs

This repository contains **two separate npm projects**, each with its own
`package.json` and lockfile. It is not configured as an npm workspace.

### Root project

Run `npm ci` from the repository root. This installs the API and development
runner dependencies listed in the root `package.json`, such as Express, the
OpenAI SDK, `dotenv`, and `express-rate-limit`. The root `package-lock.json`
records their exact dependency tree.

### Client project

Run `npm --prefix client ci`. The `--prefix client` option tells npm to operate
inside `client/`. This installs React, Vite, TypeScript, ESLint, and their
development dependencies using `client/package-lock.json`.

Both installs are needed for a fresh clone. In particular, `dev.js` starts
Vite from `client/node_modules`; installing only the root dependencies will
not install the client tooling.

`npm ci` is intended for reproducible installs from a committed lockfile. It
recreates that project's `node_modules` directory and does not update the
lockfile. Use `npm install` when intentionally changing dependencies and
updating the corresponding lockfile.

## 9. Environment variables and secret handling

The server loads configuration from `.env` in the repository root:

| Variable | Purpose |
| --- | --- |
| `AI_KEY` | Secret key for the configured AI provider |
| `AI_URL` | OpenAI-compatible API base URL |
| `AI_MODEL` | Model name sent with each translation request |
| `PORT` | API listening port; defaults to `3001` |

`.env.example` is a safe template. Copy it to `.env`, add the real key locally,
and keep `.env` out of Git. The root `.gitignore` ignores `.env` and `.env.*`
while explicitly allowing `.env.example`.

Do not put the key in React code or in a `VITE_`-prefixed variable: values
exposed to the Vite client can end up in browser-delivered code. The key must
only be read by the server. If a real key is ever pushed, revoke it at the
provider and create a replacement; deleting the file in a later commit does
not erase the key from Git history.

## 10. Commands from the repository root

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs `dev.js`, which starts Vite on `127.0.0.1:5173` and the API with Node watch mode |
| `npm run build` | Runs the client TypeScript project build, then creates the Vite production bundle in `client/dist/` |
| `npm run lint` | Runs ESLint on the client |
| `npm test` | Runs the API integration tests with a local mock provider |
| `npm --prefix client test` | Runs client conversation tests with mocked API requests |
| `npm start` | Starts only the Express API; it does not serve the built frontend |

The `client/dist/` build output is generated and ignored by Git. There is no
deployment or production static-file server configured in this project yet.

## 11. Automated tests

### API tests

The test suite uses Node's built-in `node:test` runner, so it does not add a
test-framework dependency. It starts the API as a child process with test-only
provider settings and runs a local mock OpenAI-compatible server.

The tests check that:

- Afrikaans, Spanish, and French are accepted and mapped to the expected
  provider instructions.
- Retired or unknown languages are rejected without calling the provider.
- Blank text is rejected and oversized JSON receives `413`.
- A provider failure returns the API's general `502` message.

The tests do not contact Groq, use a real API key, or prove that a translation
is linguistically correct. They verify application behavior and the API
contract.

### Client tests

The client test suite uses Vitest, jsdom, and React Testing Library. It mocks
`fetch`, so the tests do not call the local API, contact Groq, or require a
provider key. The tests cover the initial screen, multiple messages using the
conversation's selected language, pending state and duplicate-submit
protection, retrying failed requests without duplicating a turn, starting a new
conversation, and Enter/Shift+Enter behavior.

## 12. What the green GitHub check means

The workflow is defined in `.github/workflows/ci.yml`. It runs when code is
pushed to `main` or when a pull request targets `main`.

```mermaid
flowchart LR
    change["Push or pull request"] --> runner["GitHub Actions runner<br/>Ubuntu + Node 22"]
    runner --> install["Install root and client dependencies"]
    install --> syntax["Check server syntax"]
    syntax --> tests["Run API tests"]
    tests --> ui["Run client tests"]
    ui --> lint["Lint client"]
    lint --> build["Build client"]
    build --> status{"All checks pass?"}
    status -->|"Yes"| green["✓ Green check on the commit"]
    status -->|"No"| red["✗ Failed check; inspect workflow logs"]

    classDef change fill:#e8f2ff,stroke:#2864b4,color:#17335d,stroke-width:2px
    classDef runner fill:#f1e9ff,stroke:#7541b8,color:#30145b,stroke-width:2px
    classDef checks fill:#fff1d6,stroke:#b76e00,color:#4a2c00,stroke-width:2px
    classDef success fill:#e7f5ec,stroke:#25834a,color:#153d25,stroke-width:2px
    classDef failure fill:#ffe8e8,stroke:#b42318,color:#5b1712,stroke-width:2px

    class change change
    class runner runner
    class install,syntax,tests,ui,lint,build checks
    class green success
    class red failure
```

The green check means GitHub's separate runner completed the configured
install, syntax, API test, client test, lint, and build steps successfully for
that commit. It does **not** mean the app was deployed, that a real AI request
was made, or that a human verified the translation. The workflow needs no
provider secret because both test suites use mocked providers or requests.

To investigate a failed check, open the commit on GitHub, select the failed
check, and expand the first failing step in the workflow logs. A red check
usually identifies a reproducible install, syntax, test, lint, or build error.

## 13. Current limitations

- Translation quality depends on the configured model and can vary by language,
  phrasing, and context. Verify important text with a fluent speaker.
- The app currently provides translated text only; it does not teach grammar,
  provide pronunciation, or explain corrections.
- There are no accounts, database, or persisted conversations. The current
  conversation is held in browser memory and is lost on reload or when a new
  conversation is started.
- Each message is translated independently; previous turns are not sent to the
  model as context. The app is a translation thread, not context-aware chat.
- `App.tsx` currently owns most conversation state and UI behavior. Splitting
  it into smaller components and hooks would help if the app gains more
  features.
- The API allows 10 requests per 15 minutes. Its in-memory rate limiter is not
  shared across multiple server instances.
- `npm start` starts the API only. Production hosting and serving the frontend
  have not been set up.
- The repository has no license file. No MIT license is included; public
  visibility alone does not grant permission to reuse the code.

## 14. Interview explanation

### A concise project pitch

> PollyGlot is a small full-stack AI translator. The React and TypeScript
> frontend keeps a current conversation in memory and sends each message with
> its selected target language to an Express API. The API validates and
> rate-limits each request, keeps the provider key server-side, and sends a
> translation prompt through the OpenAI SDK to an OpenAI-compatible model
> provider. I added mock-provider API tests, mocked client conversation tests,
> and a GitHub Actions workflow for clean installs, tests, lint, and build
> checks.

### Design choices you can explain

- **Why a backend?** The provider credential must stay secret; browser code is
  visible to users.
- **Why the Vite proxy?** In development it forwards `/api` to Express, so the
  browser can make a same-origin request without exposing a separate API URL
  in the client.
- **Why two lockfiles?** The root API and `client/` are separate npm projects,
  with different runtime and development dependencies.
- **Why validate and rate-limit?** Validation rejects blank input and
  unsupported targets before the paid provider call. The JSON size limit and
  rate limiter also constrain accidental or abusive requests.
- **Why mock the provider in tests?** The API contract can be tested without
  network dependence, provider cost, or a real secret.
- **Why mock client requests?** Conversation behavior can be tested without
  relying on the API server or making live, potentially billable translations.
- **What does CI prove?** It shows the code installs, passes the configured API
  and client tests, lint, and build. It does not prove model translation
  quality.

## 15. Repository map

```text
.
├── client/
│   ├── public/                 # Local artwork and favicon
│   ├── src/                    # React application and CSS
│   ├── package.json            # Frontend dependencies and scripts
│   └── package-lock.json       # Frontend dependency lockfile
├── docs/
│   ├── assets/
│   │   └── demo.gif            # README demo recording
│   └── project-guide.md        # This guide
├── test/
│   └── server.test.js          # API integration tests with mock provider
├── .github/workflows/ci.yml    # Build/test/lint workflow
├── .env.example                # Safe configuration template
├── .gitignore                  # Excludes local dependencies, build, and secrets
├── dev.js                      # Starts the local client and API
├── package.json                # Server dependencies and root commands
├── package-lock.json           # Server dependency lockfile
└── server.js                   # Express translation API
```
