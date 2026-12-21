// Stand-in for `virtual:pwa-register/react` in the tests: vite-plugin-pwa's virtual module does not resolve under vitest on Windows
// (it hands node a `file:///@vite-plugin-pwa/...` URL). Every test of the update prompt passes its own registration, so this is never called.
export function useRegisterSW(): never {
  throw new Error('useRegisterSW is only available in the built app; pass a registration')
}
