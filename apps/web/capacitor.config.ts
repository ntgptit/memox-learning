import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Android and iOS shell (WBS 6.2, docs/runbooks/capacitor-setup.md). The native
 * apps load the same bundle as the PWA from `dist`, copied in by `pnpm cap:sync`.
 * There is no `server.url`: a build never live-reloads from a dev machine.
 */
const config: CapacitorConfig = {
  appId: 'com.memox.learning',
  appName: 'MemoX',
  webDir: 'dist',
  plugins: {
    // Android pads the entire WebView. Match the Android copy of index.html from the Capacitor hooks.
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'contain',
    },
    // Native SQLite under PowerSync (WBS-REL-REL-008). @powersync/capacitor does not support encryption on
    // Android/iOS yet, matching the web build, which does not encrypt either. On iOS the file stays in Library,
    // out of the user-visible Documents folder.
    // Review reminders (WBS-SRS-REL-001): a one-colour status-bar icon (android/app/src/main/res/drawable/ic_stat_reminder.xml)
    // tinted with --primary of :root in src/index.css (tokens-contrast.contract.test.ts keeps them equal); iOS shows the app icon.
    LocalNotifications: {
      smallIcon: 'ic_stat_reminder',
      iconColor: '#5b3fe4',
    },
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosIsEncryption: false,
      androidIsEncryption: false,
    },
  },
}

export default config
