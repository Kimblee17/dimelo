import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine } from '../../app/engine'
import { loadContent } from '../../content'
import { createSrs } from '../../srs/scheduler'
import { parseBackup } from '../../storage/backup'
import { openDb } from '../../storage/db'
import { createRepo } from '../../storage/repo'
import type { Speech } from '../../speech'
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

  describe('voix', () => {
    const speechWith = (canListen: boolean, voiceReady: boolean) => {
      const speak = vi.fn()
      const speech: Speech = {
        recognizer: { supported: canListen, listen: vi.fn() },
        speaker: { ready: async () => voiceReady, speak, cancel: vi.fn() },
      }
      return { speech, speak }
    }

    it('active et désactive la réponse à voix haute et la lecture des réponses', async () => {
      const engine = await makeEngine()
      const { speech } = speechWith(true, true)
      render(<SettingsScreen engine={engine} speech={speech} onBack={vi.fn()} now={now} download={vi.fn()} />)
      const voice = await screen.findByRole('checkbox', { name: 'Répondre à voix haute' })
      await waitFor(() => expect(voice).toBeChecked())
      await userEvent.click(voice)
      expect(await screen.findByText('Tu répondras au clavier.')).toBeInTheDocument()
      const audio = screen.getByRole('checkbox', { name: 'Écouter les réponses' })
      await waitFor(() => expect(audio).toBeEnabled())
      await userEvent.click(audio)
      expect(await screen.findByText('Les réponses ne seront plus lues.')).toBeInTheDocument()
      expect(await engine.getSettings()).toMatchObject({ voice: false, audio: false })
    })

    it('choisir une vitesse l’enregistre et la fait entendre', async () => {
      const engine = await makeEngine()
      const { speech, speak } = speechWith(true, true)
      render(<SettingsScreen engine={engine} speech={speech} onBack={vi.fn()} now={now} download={vi.fn()} />)
      await userEvent.click(await screen.findByRole('button', { name: 'Lente' }))
      expect(await screen.findByText('Vitesse de la voix enregistrée.')).toBeInTheDocument()
      expect(speak).toHaveBeenCalledWith('¡Hola! ¿Qué tal?', 0.7)
      expect(screen.getByRole('button', { name: 'Lente' })).toHaveAttribute('aria-pressed', 'true')
      expect((await engine.getSettings()).ttsRate).toBe(0.7)
    })

    it('sans reconnaissance ni voix es-ES : options désactivées, avec une explication', async () => {
      const engine = await makeEngine()
      const { speech } = speechWith(false, false)
      render(<SettingsScreen engine={engine} speech={speech} onBack={vi.fn()} now={now} download={vi.fn()} />)
      expect(await screen.findByText(/Aucune voix espagnole \(Espagne\)/)).toBeInTheDocument()
      expect(screen.getByText(/ne permet pas de dicter tes réponses/)).toBeInTheDocument()
      expect(screen.getByRole('checkbox', { name: 'Répondre à voix haute' })).toBeDisabled()
      expect(screen.getByRole('checkbox', { name: 'Écouter les réponses' })).toBeDisabled()
      expect(screen.queryByRole('group', { name: 'Vitesse de la voix' })).not.toBeInTheDocument()
    })

    it('synthèse en erreur : traitée comme sans voix ; quitter l’écran coupe la lecture', async () => {
      const engine = await makeEngine()
      const cancel = vi.fn()
      const speech: Speech = {
        recognizer: { supported: true, listen: vi.fn() },
        speaker: { ready: () => Promise.reject(new Error('audio')), speak: vi.fn(), cancel },
      }
      const { unmount } = render(<SettingsScreen engine={engine} speech={speech} onBack={vi.fn()} now={now} download={vi.fn()} />)
      expect(await screen.findByText(/Aucune voix espagnole \(Espagne\)/)).toBeInTheDocument()
      expect(cancel).not.toHaveBeenCalled()
      unmount()
      expect(cancel).toHaveBeenCalled()
    })
  })
})
