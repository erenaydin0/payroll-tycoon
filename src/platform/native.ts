/**
 * Capacitor implementations of the platform interfaces. Loaded only inside the native app (see index.ts), so the
 * web build never runs this code. The factories take the plugin objects so tests can pass fakes.
 */
import type { AppPlugin } from '@capacitor/app'
import { SystemBars as CapacitorSystemBars } from '@capacitor/core'
import type { FilesystemPlugin } from '@capacitor/filesystem'
import type { LocalNotificationsPlugin } from '@capacitor/local-notifications'
import type { PreferencesPlugin } from '@capacitor/preferences'
import type { SharePlugin } from '@capacitor/share'
import type { Files, FileDom } from './files'
import { pickWithInput } from './files'
import type { Haptics } from './haptics'
import type { LifecycleHub } from './lifecycle'
import type { NotificationPermission, Notifications } from './notifications'
import { createLocalNotifications, type NotificationPort } from './localNotifications'
import type { StorageBackend } from './storage'
import { createSystemBars } from './nativeBars'
import type { SystemBars } from './systemBars'

export function preferencesBackend(preferences: Pick<PreferencesPlugin, 'keys' | 'get' | 'set'>): StorageBackend {
  return {
    keys: async () => (await preferences.keys()).keys,
    get: async (key) => (await preferences.get({ key })).value,
    set: (key, value) => preferences.set({ key, value }),
  }
}

/** The Share plugin rejects with this message when the player closes the sheet (iOS and Android sources). */
const SHARE_CANCELLED = /cancel/i

export function shareFiles(
  filesystem: Pick<FilesystemPlugin, 'writeFile'>,
  share: Pick<SharePlugin, 'share'>,
  dom: FileDom,
  cacheDirectory: Parameters<FilesystemPlugin['writeFile']>[0]['directory'],
  utf8: Parameters<FilesystemPlugin['writeFile']>[0]['encoding'],
): Files {
  return {
    async saveBackup(filename, json) {
      // The cache directory is shareable on Android without extra FileProvider paths.
      const { uri } = await filesystem.writeFile({ path: filename, data: json, directory: cacheDirectory, encoding: utf8 })
      try {
        await share.share({ title: filename, files: [uri] })
        return 'shared'
      } catch (error) {
        if (error instanceof Error && SHARE_CANCELLED.test(error.message)) return 'cancelled'
        throw error
      }
    },
    pickBackup: (maxBytes) => pickWithInput(dom, maxBytes),
  }
}

const permissionOf = (display: string): NotificationPermission => (display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt')

/** Maps the Capacitor plugin onto the small port the notification rules use (rules: notifications.ts). */
export function capacitorNotificationPort(
  plugin: Pick<LocalNotificationsPlugin, 'checkPermissions' | 'requestPermissions' | 'schedule' | 'cancel' | 'getPending'>,
): NotificationPort {
  return {
    checkPermission: async () => permissionOf((await plugin.checkPermissions()).display),
    requestPermission: async () => permissionOf((await plugin.requestPermissions()).display),
    // Inexact on Android: a reminder does not need to be to the minute, and exact alarms would open the system
    // "Alarms & reminders" settings screen on Android 12 and later.
    schedule: async (items) => {
      await plugin.schedule({
        notifications: items.map(({ id, title, body, at }) => ({ id, title, body, schedule: { at: new Date(at) }, isExactNotification: false })),
      })
    },
    cancel: (ids) => plugin.cancel({ notifications: ids.map((id) => ({ id })) }),
    pendingIds: async () => (await plugin.getPending()).notifications.map((notification) => notification.id),
  }
}

export interface NativePlatform {
  backend: StorageBackend
  haptics: Haptics
  systemBars: SystemBars
  files: Files
  notifications: Notifications
  version: string
}

export async function loadNative(hub: LifecycleHub, dom: FileDom): Promise<NativePlatform> {
  const [{ App }, { Preferences }, { Haptics, ImpactStyle, NotificationType }, { Filesystem, Directory, Encoding }, { Share }, { LocalNotifications }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/preferences'),
    import('@capacitor/haptics'),
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
    import('@capacitor/local-notifications'),
  ])
  attachAppLifecycle(App, hub)
  const quiet = (promise: Promise<void>) => { promise.catch(() => {}) }
  const info = await App.getInfo().catch(() => null)
  return {
    backend: preferencesBackend(Preferences),
    haptics: {
      tap: () => quiet(Haptics.impact({ style: ImpactStyle.Light })),
      success: () => quiet(Haptics.notification({ type: NotificationType.Success })),
      warning: () => quiet(Haptics.notification({ type: NotificationType.Warning })),
    },
    systemBars: createSystemBars(CapacitorSystemBars),
    files: shareFiles(Filesystem, Share, dom, Directory.Cache, Encoding.UTF8),
    notifications: createLocalNotifications(capacitorNotificationPort(LocalNotifications)),
    version: info ? `${info.version} (${info.build})` : 'unknown',
  }
}

function attachAppLifecycle(app: Pick<AppPlugin, 'addListener'>, hub: LifecycleHub): void {
  void app.addListener('pause', () => hub.pause())
  void app.addListener('resume', () => hub.resume())
}
