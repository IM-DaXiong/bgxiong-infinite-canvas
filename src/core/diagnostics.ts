type DiagnosticLog = (topic: string, message: string, details?: unknown) => void;

export interface CanvasDiagnostics {
  log?: DiagnosticLog;
  warn?: DiagnosticLog;
  error?: DiagnosticLog;
  flush?: () => Promise<void> | void;
}

let diagnostics: CanvasDiagnostics = {};

export function setCanvasDiagnostics(next: CanvasDiagnostics): void {
  diagnostics = next;
}

export function log(topic: string, message: string, details?: unknown): void {
  diagnostics.log?.(topic, message, details);
}

export function logWarn(topic: string, message: string, details?: unknown): void {
  diagnostics.warn?.(topic, message, details);
}

export function logError(topic: string, message: string, details?: unknown): void {
  diagnostics.error?.(topic, message, details);
}

export async function flushFrontendLogs(): Promise<void> {
  await diagnostics.flush?.();
}
