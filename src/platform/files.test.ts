import { describe, expect, it, vi } from 'vitest'
import { BackupTooLargeError, createWebFiles, REVOKE_DELAY_MS, type FileDom } from './files'
import { createWebHaptics, WEB_VIBRATION } from './haptics'
import { preferencesBackend, shareFiles } from './native'

type FakeInput = {
  type: string; accept: string; hidden: boolean; href: string; download: string
  files: Array<{ size: number; text: () => Promise<string> }> | null
  click: () => void; remove: () => void
  listeners: Map<string, () => void>
  addEventListener: (type: string, listener: () => void) => void
}

function fakeDom() {
  const created: FakeInput[] = []
  const timers: Array<[() => void, number]> = []
  const url = { createObjectURL: vi.fn(() => 'blob:1'), revokeObjectURL: vi.fn() }
  const element = (): FakeInput => {
    const el: FakeInput = {
      type: '', accept: '', hidden: false, href: '', download: '', files: null,
      click: vi.fn(), remove: vi.fn(), listeners: new Map(),
      addEventListener: (type, listener) => { el.listeners.set(type, listener) },
    }
    created.push(el)
    return el
  }
  const dom = {
    document: { createElement: element, body: { append: vi.fn() } },
    url,
    setTimeout: (callback: () => void, ms: number) => { timers.push([callback, ms]) },
  } as unknown as FileDom
  return { dom, created, timers, url }
}

const file = (text: string) => ({ size: text.length, text: async () => text })

describe('web files', () => {
  it('saves a backup as a download and revokes the URL later', async () => {
    const { dom, created, timers, url } = fakeDom()
    await expect(createWebFiles(dom).saveBackup('payroll-tycoon-ay-3.json', '{}')).resolves.toBe('downloaded')
    expect(created[0].download).toBe('payroll-tycoon-ay-3.json')
    expect(created[0].href).toBe('blob:1')
    expect(created[0].click).toHaveBeenCalled()
    expect(url.revokeObjectURL).not.toHaveBeenCalled()
    expect(timers[0][1]).toBe(REVOKE_DELAY_MS)
    timers[0][0]()
    expect(url.revokeObjectURL).toHaveBeenCalledWith('blob:1')
  })

  it('reads the chosen file', async () => {
    const { dom, created } = fakeDom()
    const picked = createWebFiles(dom).pickBackup(1000)
    const input = created[0]
    expect(input.type).toBe('file')
    expect(input.click).toHaveBeenCalled()
    input.files = [file('{"version":2}')]
    input.listeners.get('change')!()
    await expect(picked).resolves.toBe('{"version":2}')
    expect(input.remove).toHaveBeenCalled()
  })

  it('a closed picker gives null', async () => {
    const { dom, created } = fakeDom()
    const picked = createWebFiles(dom).pickBackup(1000)
    created[0].listeners.get('cancel')!()
    await expect(picked).resolves.toBeNull()
  })

  it('refuses a file larger than a backup can be', async () => {
    const { dom, created } = fakeDom()
    const picked = createWebFiles(dom).pickBackup(5)
    created[0].files = [file('0123456789')]
    created[0].listeners.get('change')!()
    await expect(picked).rejects.toBeInstanceOf(BackupTooLargeError)
  })
})

describe('native files', () => {
  it('writes the backup to the cache directory and opens the share sheet', async () => {
    const writeFile = vi.fn(async () => ({ uri: 'file:///cache/b.json' }))
    const share = vi.fn(async () => ({}))
    const files = shareFiles({ writeFile }, { share }, fakeDom().dom, 'CACHE' as never, 'utf8' as never)
    await expect(files.saveBackup('b.json', '{}')).resolves.toBe('shared')
    expect(writeFile).toHaveBeenCalledWith({ path: 'b.json', data: '{}', directory: 'CACHE', encoding: 'utf8' })
    expect(share).toHaveBeenCalledWith({ title: 'b.json', files: ['file:///cache/b.json'] })
  })

  it('a closed share sheet is a cancel, other errors are thrown', async () => {
    const writeFile = async () => ({ uri: 'file:///x' })
    const cancelled = shareFiles({ writeFile }, { share: async () => { throw new Error('Share canceled') } }, fakeDom().dom, undefined, undefined)
    await expect(cancelled.saveBackup('b.json', '{}')).resolves.toBe('cancelled')
    const broken = shareFiles({ writeFile }, { share: async () => { throw new Error('No activity') } }, fakeDom().dom, undefined, undefined)
    await expect(broken.saveBackup('b.json', '{}')).rejects.toThrow('No activity')
  })

  it('the Preferences backend maps keys, get and set', async () => {
    const data = new Map([['payroll-tycoon.save', 's']])
    const backend = preferencesBackend({
      keys: async () => ({ keys: [...data.keys()] }),
      get: async ({ key }) => ({ value: data.get(key) ?? null }),
      set: async ({ key, value }) => { data.set(key, value) },
    })
    expect(await backend.keys()).toEqual(['payroll-tycoon.save'])
    expect(await backend.get('payroll-tycoon.save')).toBe('s')
    expect(await backend.get('missing')).toBeNull()
    await backend.set('payroll-tycoon.wallet', 'w')
    expect(data.get('payroll-tycoon.wallet')).toBe('w')
  })
})

describe('web haptics', () => {
  it('vibrates where the browser can and stays quiet where it cannot', () => {
    const vibrate = vi.fn(() => true)
    createWebHaptics({ vibrate }).warning()
    expect(vibrate).toHaveBeenCalledWith(WEB_VIBRATION.warning)
    expect(() => createWebHaptics({}).tap()).not.toThrow()
    expect(() => createWebHaptics(undefined).success()).not.toThrow()
  })
})
