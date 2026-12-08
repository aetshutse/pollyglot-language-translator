import express from 'express'
import { rateLimit } from 'express-rate-limit'

const app = express()
const port = Number(process.env.PORT ?? 3001)
const allowedLanguages = new Set(['French', 'Spanish', 'Japanese'])

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port number.')
}

app.use(express.json({ limit: '10kb' }))

const translateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({
      message: 'Too many requests. Please try again in 15 minutes.',
    })
  },
})

app.post('/api/translate', translateLimiter, (request, response) => {
  const { sourceText, targetLanguage } = request.body ?? {}

  if (
    typeof sourceText !== 'string' ||
    sourceText.trim().length === 0 ||
    !allowedLanguages.has(targetLanguage)
  ) {
    response.status(400).json({
      message: 'Provide text and a supported target language.',
    })
    return
  }

  response.status(501).json({
    message: 'Translation service is not configured yet.',
  })
})

app.use((error, _request, response, next) => {
  if (error.type === 'entity.too.large') {
    response.status(413).json({ message: 'Request body is too large.' })
    return
  }

  if (error instanceof SyntaxError && 'body' in error) {
    response.status(400).json({ message: 'Request body must be valid JSON.' })
    return
  }

  next(error)
})

app.listen(port, () => {
  console.log(`PollyGlot API listening on port ${port}`)
})
