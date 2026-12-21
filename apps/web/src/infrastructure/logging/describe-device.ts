export type DeviceKind = Readonly<{ os: string; browser: string }>

const OS_RULES: readonly (readonly [RegExp, string])[] = [
  [/Android/, 'Android'],
  [/iPhone|iPod/, 'iOS'],
  [/iPad/, 'iPadOS'],
  [/CrOS/, 'ChromeOS'],
  [/Windows/, 'Windows'],
  [/Macintosh|Mac OS X/, 'macOS'],
  [/Linux/, 'Linux'],
]

const BROWSER_RULES: readonly (readonly [RegExp, string])[] = [
  [/EdgA?\/|EdgiOS\//, 'Edge'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/OPR\/|OPiOS\//, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/CriOS\/|Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]

function firstMatch(text: string, rules: readonly (readonly [RegExp, string])[]): string | null {
  return rules.find(([pattern]) => pattern.test(text))?.[1] ?? null
}

export function describeDevice(userAgent: string, maxTouchPoints = 0): DeviceKind {
  const os = firstMatch(userAgent, OS_RULES) ?? 'Other'
  return {
    os: os === 'macOS' && maxTouchPoints > 1 ? 'iPadOS' : os,
    browser: firstMatch(userAgent, BROWSER_RULES) ?? 'Other',
  }
}
