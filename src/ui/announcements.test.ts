import { describe, expect, it } from 'vitest'
import { pickAnnouncement, type AnnouncementInput } from './announcements'

const none: AnnouncementInput = {
  persistent: true,
  failed: false,
  updateAvailable: false,
  placementOffered: false,
  season2Announce: false,
  backupDue: false,
}

describe('pickAnnouncement', () => {
  it('rien à annoncer', () => {
    expect(pickAnnouncement(none, new Set())).toBeNull()
  })

  it('une seule annonce, la plus importante', () => {
    const all: AnnouncementInput = {
      persistent: false,
      failed: true,
      updateAvailable: true,
      placementOffered: true,
      season2Announce: true,
      backupDue: true,
    }
    expect(pickAnnouncement(all, new Set())).toBe('storage')
    expect(pickAnnouncement({ ...all, persistent: true }, new Set())).toBe('read-failed')
    expect(pickAnnouncement({ ...none, placementOffered: true, backupDue: true }, new Set())).toBe('placement')
    expect(pickAnnouncement({ ...none, season2Announce: true, backupDue: true }, new Set())).toBe('season2')
  })

  it('une annonce masquée laisse la place à la suivante', () => {
    const input = { ...none, updateAvailable: true, backupDue: true }
    expect(pickAnnouncement(input, new Set(['update']))).toBe('backup')
    expect(pickAnnouncement(input, new Set(['update', 'backup']))).toBeNull()
  })
})
