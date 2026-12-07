/**
 * Save backups as a JSON file and read one back.
 * Web: export is a download through an object URL; native: the file goes to the app cache and the share sheet
 * opens (Files, AirDrop, mail...). Import on both is a file input, which WKWebView and Android WebView support.
 * Both must be called from a tap: browsers only open pickers and downloads during a user gesture.
 */

export type BackupSaved = 'downloaded' | 'shared' | 'cancelled'

export interface Files {
  saveBackup(filename: string, json: string): Promise<BackupSaved>
  /** The chosen file's text, or null when the player closes the picker. Throws BackupTooLargeError past maxBytes. */
  pickBackup(maxBytes: number): Promise<string | null>
}

export class BackupTooLargeError extends Error {
  constructor() {
    super('The chosen file is too large to be a game backup')
    this.name = 'BackupTooLargeError'
  }
}

/** What the web implementation touches; the real document and URL in the browser, fakes in tests. */
export interface FileDom {
  document: Pick<Document, 'createElement'> & { body: Pick<HTMLElement, 'append'> }
  url: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>
  setTimeout: (callback: () => void, ms: number) => unknown
}

/** iOS starts a download after the click returns: revoking the URL at once can cancel it. */
export const REVOKE_DELAY_MS = 10_000

export function downloadBackup(dom: FileDom, filename: string, json: string): BackupSaved {
  const href = dom.url.createObjectURL(new Blob([json], { type: 'application/json' }))
  const link = dom.document.createElement('a')
  link.href = href
  link.download = filename
  link.click()
  dom.setTimeout(() => dom.url.revokeObjectURL(href), REVOKE_DELAY_MS)
  return 'downloaded'
}

export function pickWithInput(dom: FileDom, maxBytes: number): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = dom.document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json'
    input.hidden = true
    let settled = false
    const finish = (run: () => void) => {
      if (settled) return
      settled = true
      input.remove()
      run()
    }
    input.addEventListener('cancel', () => finish(() => resolve(null)))
    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (!file) { finish(() => resolve(null)); return }
      if (file.size > maxBytes) { finish(() => reject(new BackupTooLargeError())); return }
      file.text().then(
        (text) => finish(() => resolve(text)),
        (error: unknown) => finish(() => reject(error)),
      )
    })
    // Some WebViews only open a picker for an input that is in the document.
    dom.document.body.append(input)
    input.click()
  })
}

export function createWebFiles(dom: FileDom): Files {
  return {
    saveBackup: async (filename, json) => downloadBackup(dom, filename, json),
    pickBackup: (maxBytes) => pickWithInput(dom, maxBytes),
  }
}
