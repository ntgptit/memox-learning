export const logLevels = ['debug', 'info', 'warn', 'error'] as const;
export type LogLevel = (typeof logLevels)[number];

export type LogRecord = Readonly<{
  level: LogLevel;
  logger: string;
  message: string;
  error?: unknown;
}>;

export type LogSink = (record: LogRecord) => void;

export type Logger = Readonly<Record<LogLevel, (message: string, error?: unknown) => void>>;

export const consoleSink: LogSink = ({ level, logger, message, error }) => {
  const line = `[${logger}] ${message}`;
  if (error === undefined) {
    console[level](line);
    return;
  }
  console[level](line, error);
};

export const defaultThreshold: LogLevel = import.meta.env.PROD ? 'warn' : 'debug';

let sink: LogSink = consoleSink;
let threshold: LogLevel = defaultThreshold;

export function configureLogging(options: { sink?: LogSink; threshold?: LogLevel }): () => void {
  const previous = { sink, threshold };
  sink = options.sink ?? sink;
  threshold = options.threshold ?? threshold;
  return () => {
    sink = previous.sink;
    threshold = previous.threshold;
  };
}

export function createLogger(name: string): Logger {
  const write =
    (level: LogLevel) =>
    (message: string, error?: unknown): void => {
      if (logLevels.indexOf(level) < logLevels.indexOf(threshold)) {
        return;
      }
      sink(
        error === undefined
          ? { level, logger: name, message }
          : { level, logger: name, message, error },
      );
    };
  return { debug: write('debug'), info: write('info'), warn: write('warn'), error: write('error') };
}
