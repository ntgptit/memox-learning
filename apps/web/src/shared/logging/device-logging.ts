import { configureLogging, consoleSink, createLogger, defaultThreshold, logLevels, type LogSink } from './logger'
import { reportStartup } from './startup-marks'

const log = createLogger('device-logging')

let installed = false

export function installDeviceLogging(options: { deviceSink?: LogSink | undefined } = {}): void {
  if (installed) return
  installed = true
  const { deviceSink } = options
  if (deviceSink !== undefined) {
    const consoleFrom = logLevels.indexOf(defaultThreshold)
    const remoteFrom = logLevels.indexOf('info')
    configureLogging({
      threshold: consoleFrom < remoteFrom ? defaultThreshold : 'info',
      sink: (record) => {
        const level = logLevels.indexOf(record.level)
        if (level >= remoteFrom) deviceSink(record)
        if (level >= consoleFrom) consoleSink(record)
      },
    })
  }
  window.addEventListener('error', (event) => log.error('uncaught error', event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => log.error('unhandled promise rejection', event.reason))
  window.addEventListener('online', () => log.info('browser reports online'))
  window.addEventListener('offline', () => log.info('browser reports offline'))
  log.info('device logging started')
  reportStartup(createLogger('startup'))
}
