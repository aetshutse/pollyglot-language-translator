import { spawn } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDirectory = dirname(fileURLToPath(import.meta.url))
const clientDirectory = resolve(rootDirectory, 'client')
const viteCli = resolve(clientDirectory, 'node_modules', 'vite', 'bin', 'vite.js')

const processes = [
  spawn(process.execPath, [viteCli, '--host', '127.0.0.1'], {
    cwd: clientDirectory,
    stdio: 'inherit',
  }),
  spawn(process.execPath, ['--watch', 'server.js'], {
    cwd: rootDirectory,
    stdio: 'inherit',
  }),
]

let shuttingDown = false

function stopProcesses(exitCode) {
  if (shuttingDown) return
  shuttingDown = true
  process.exitCode = exitCode

  for (const child of processes) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill()
    }
  }
}

for (const child of processes) {
  child.on('error', (error) => {
    console.error('Failed to start a development process:', error)
    stopProcesses(1)
  })

  child.on('exit', (code) => {
    if (!shuttingDown) {
      stopProcesses(code ?? 1)
    }
  })
}

process.on('SIGINT', () => stopProcesses(0))
process.on('SIGTERM', () => stopProcesses(0))
