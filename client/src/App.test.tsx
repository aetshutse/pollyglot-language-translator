import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('translator start screen', () => {
  it('shows the app title and selects Afrikaans by default', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'PollyGlot' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Afrikaans/ })).toBeChecked()
  })
})
