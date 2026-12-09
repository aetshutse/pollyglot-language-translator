import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const serverPath = fileURLToPath(new URL('../server.js', import.meta.url))
const rootPath = fileURLToPath(new URL('../', import.meta.url))

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve(server.address().port))
  })
}

async function getAvailablePort() {
  const server = createServer()
  const port = await listen(server)
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
  return port
}

function waitForStartup(child) {
  return new Promise((resolve, reject) => {
    let stdout = ''
    let stderr = ''

    const timeout = setTimeout(
      () => finish(new Error(`API startup timed out.\n${stdout}\n${stderr}`)),
      5000,
    )

    function finish(error) {
      clearTimeout(timeout)
      child.stdout.off('data', onStdout)
      child.stderr.off('data', onStderr)
      child.off('error', onError)
      child.off('exit', onExit)
      if (error) reject(error)
      else resolve()
    }

    function onStdout(chunk) {
      stdout += chunk
      if (stdout.includes('PollyGlot API listening')) finish()
    }

    function onStderr(chunk) {
      stderr += chunk
    }

    function onError(error) {
      finish(error)
    }

    function onExit(code, signal) {
      finish(
        new Error(
          `API exited before startup (code ${code}, signal ${signal}).\n${stdout}\n${stderr}`,
        ),
      )
    }

    child.stdout.on('data', onStdout)
    child.stderr.on('data', onStderr)
    child.once('error', onError)
    child.once('exit', onExit)
  })
}

function stopProcess(child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve()
  }

  const exited = once(child, 'exit')
  child.kill()
  return exited
}

test('translation API validates targets and handles provider responses', async (t) => {
  const providerRequests = []
  let providerShouldFail = false
  const provider = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    providerRequests.push(JSON.parse(body))

    if (providerShouldFail) {
      response.writeHead(500, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ error: { message: 'Mock failure' } }))
      return
    }

    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(
      JSON.stringify({
        id: 'chatcmpl-test',
        object: 'chat.completion',
        created: 0,
        model: 'mock-model',
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: 'Mock translation' },
            finish_reason: 'stop',
          },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      }),
    )
  })

  const providerPort = await listen(provider)
  const apiPort = await getAvailablePort()
  const app = spawn(process.execPath, [serverPath], {
    cwd: rootPath,
    env: {
      ...process.env,
      AI_KEY: 'test-key',
      AI_URL: `http://127.0.0.1:${providerPort}/v1`,
      AI_MODEL: 'mock-model',
      PORT: String(apiPort),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  try {
    await waitForStartup(app)
    const translate = (sourceText, targetLanguage) =>
      fetch(`http://127.0.0.1:${apiPort}/api/translate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sourceText, targetLanguage }),
      })

    await t.test('translates into each supported target', async (t) => {
      const cases = [
        ['Afrikaans', 'standard South African Afrikaans'],
        ['Spanish', 'Spanish'],
        ['French', 'French'],
      ]

      for (const [language, instruction] of cases) {
        await t.test(language, async () => {
          providerRequests.length = 0
          const response = await translate('Hello', language)

          assert.equal(response.status, 200)
          assert.deepEqual(await response.json(), {
            translatedText: 'Mock translation',
          })
          assert.equal(providerRequests.length, 1)
          assert.equal(
            providerRequests[0].messages[1].content,
            `Translate into ${instruction}:\n\nHello`,
          )
        })
      }
    })

    await t.test('rejects unsupported and retired target languages', async () => {
      providerRequests.length = 0

      for (const targetLanguage of ['Setswana', 'isiZulu', 'Japanese', 'Zulu']) {
        const response = await translate('Hello', targetLanguage)
        assert.equal(response.status, 400)
      }

      assert.equal(providerRequests.length, 0)
    })

    await t.test('rejects empty and oversized source text', async () => {
      const emptyResponse = await translate('  ', 'Afrikaans')
      assert.equal(emptyResponse.status, 400)

      const oversizedResponse = await translate('x'.repeat(11 * 1024), 'French')
      assert.equal(oversizedResponse.status, 413)
    })

    await t.test('returns a generic error when the provider fails', async () => {
      providerShouldFail = true
      const response = await translate('Hello', 'Spanish')
      providerShouldFail = false

      assert.equal(response.status, 502)
      assert.deepEqual(await response.json(), {
        message: 'The translation service could not complete the request.',
      })
    })
  } finally {
    providerShouldFail = false
    await stopProcess(app)
    await new Promise((resolve, reject) => {
      provider.close((error) => (error ? reject(error) : resolve()))
    })
  }
})
