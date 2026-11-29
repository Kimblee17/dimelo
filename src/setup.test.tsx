import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'

describe('environnement de test', () => {
  it('rend du React dans jsdom', () => {
    render(<h1>Dímelo</h1>)
    expect(screen.getByRole('heading')).toHaveTextContent('Dímelo')
  })

  it('fournit une base IndexedDB simulée', () => {
    expect(globalThis.indexedDB).toBeDefined()
  })
})
