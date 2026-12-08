import { SystemBarsStyle } from '@capacitor/core'
import { describe, expect, it } from 'vitest'
import { BAR_STYLE, createSystemBars } from './nativeBars'
import { silentSystemBars } from './systemBars'

describe('system bars', () => {
  it('maps icon colour to the Capacitor style named after the background', () => {
    expect(BAR_STYLE.dark).toBe(SystemBarsStyle.Light) // dark icons: a light bar
    expect(BAR_STYLE.light).toBe(SystemBarsStyle.Dark) // light icons: a dark bar
  })

  it('sends the style to the plugin and swallows a rejection', async () => {
    const calls: SystemBarsStyle[] = []
    const bars = createSystemBars({ setStyle: async ({ style }) => { calls.push(style); throw new Error('no plugin') } })
    bars.setContent('light')
    bars.setContent('dark')
    await Promise.resolve()
    expect(calls).toEqual([SystemBarsStyle.Dark, SystemBarsStyle.Light])
  })

  it('does nothing in the browser', () => {
    expect(() => silentSystemBars.setContent('dark')).not.toThrow()
  })
})
