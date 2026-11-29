import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine } from '../../app/engine'
import { loadContent } from '../../content'
import { createSrs } from '../../srs/scheduler'
import { parseBackup } from '../../storage/backup'
import { openDb } from '../../storage/db'
import { createRepo } from '../../storage/repo'
import { SettingsScreen } from './SettingsScreen'

let counter = 0
async function makeEngine() {
  const repo = createRepo(openDb(`test-settings-${Date.now()}-${counter++}`))
  return createEngine({ content: loadContent(), repo, srs: await createSrs() })
}
const now = () => new Date('2026-12-01T10:00:00Z')

describe('SettingsScreen', () => {
  it('télécharge une sauvegarde valide et affiche sa date', async () => {
    const engine = await makeEngine()
    await engine.discover('madrid:hola', now())
    const download = vi.fn()
    render(<SettingsScreen engine={engine} onBack={vi.fn()} now={now} download={download} />)
    expect(await screen.findByText(/Aucune sauvegarde pour l’instant/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger une sauvegarde' }))
    expect(await screen.findByText('Sauvegarde téléchargée.')).toBeInTheDocument()
    const [fileName, text] = download.mock.calls[0]
    expect(fileName).toBe('dimelo-sauvegarde-2026-12-01.json')
    expect(parseBackup(text).itemStates.map((s) => s.itemId)).toEqual(['madrid:hola'])
    expect(screen.getByText('Dernière sauvegarde : 1 décembre 2026.')).toBeInTheDocument()
  })

  it('importe une sauvegarde après confirmation', async () => {
    const source = await makeEngine()
    await source.discover('madrid:hola', now())
    const backup = await source.exportBackup(now())
    const engine = await makeEngine()
    render(<SettingsScreen engine={engine} onBack={vi.fn()} now={now} download={vi.fn()} />)

    const file = new File([JSON.stringify(backup)], 'sauvegarde.json', { type: 'application/json' })
    await userEvent.upload(await screen.findByLabelText('Importer une sauvegarde'), file)
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('1 mot et 0 session')
    await userEvent.click(screen.getByRole('button', { name: 'Remplacer ma progression' }))
    expect(await screen.findByText('Sauvegarde importée : ta progression est restaurée.')).toBeInTheDocument()
    expect((await engine.homeStats(now())).introduced).toBe(1)
  })

  it('refuse un fichier qui n’est pas une sauvegarde, sans rien modifier', async () => {
    const engine = await makeEngine()
    render(<SettingsScreen engine={engine} onBack={vi.fn()} now={now} download={vi.fn()} />)
    const file = new File(['bonjour'], 'notes.json', { type: 'application/json' })
    await userEvent.upload(await screen.findByLabelText('Importer une sauvegarde'), file)
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce fichier n’est pas une sauvegarde Dímelo.')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
