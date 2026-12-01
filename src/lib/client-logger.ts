type LogContext = Record<string, string | number | boolean | undefined>;

function write(level: 'info' | 'warn' | 'error', event: string, context: LogContext = {}) {
  if (typeof window === 'undefined') return;
  const safeContext = Object.fromEntries(Object.entries(context).filter(([, value]) => value !== undefined));
  // Use console.warn for handled errors so Next.js dev overlay does not treat operational logs as uncaught exceptions.
  const consoleMethod = level === 'error' ? 'warn' : level;
  console[consoleMethod](`[Safetly] ${event}`, level === 'error' ? { level, ...safeContext } : safeContext);
}

export const clientLogger = {
  info: (event: string, context?: LogContext) => write('info', event, context),
  warn: (event: string, context?: LogContext) => write('warn', event, context),
  error: (event: string, context?: LogContext) => write('error', event, context),
};
