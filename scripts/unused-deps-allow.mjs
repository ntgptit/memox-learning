// Dependencies of apps/web used outside an import (read by scripts/unused-deps.mjs). Each entry needs a reason; remove an entry once the
// package is gone or a source file names it (the report lists entries that are no longer needed).
export const ALLOW = [
  { name: '@capacitor/android', reason: 'Nền tảng Capacitor: `cap sync` chép vào android/ (android/capacitor.settings.gradle), không có import JS.' },
  { name: '@capacitor/ios', reason: 'Nền tảng Capacitor: `cap sync` chép vào ios/ (ios/App/CapApp-SPM/Package.swift), không có import JS.' },
  { name: '@capacitor-community/sqlite', reason: 'Peer bắt buộc của @powersync/capacitor (SQLite gốc trên máy); plugin native đăng ký qua `cap sync`.' },
  { name: '@testing-library/dom', reason: 'Peer bắt buộc của @testing-library/react (tests/setup.ts và test component).' },
  { name: '@typescript/typescript6', reason: 'JS API của TypeScript cho scripts/strip-comments.mjs, nạp bằng createRequire(apps/web/package.json) (ADR 0010).' },
  { name: '@vitest/coverage-v8', reason: 'Provider mặc định của `vitest run --coverage` (chạy tay khi đo độ phủ), Vitest tự nạp.' },
  { name: 'jsdom', reason: "Môi trường Vitest `environment: 'jsdom'` (vite.config.ts, dự án dom) và `// @vitest-environment jsdom`." },
  { name: 'oxlint', reason: 'CLI trong script `lint` của apps/web/package.json.' },
  { name: 'typescript', reason: 'CLI `tsc -b` trong script `build` và `typecheck` của apps/web/package.json.' },
  { name: 'workbox-window', reason: 'Peer của vite-plugin-pwa: module ảo virtual:pwa-register nạp nó trong bản build.' },
]
