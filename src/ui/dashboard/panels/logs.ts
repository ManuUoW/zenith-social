import type blessed from 'blessed';

const logBuffer: string[] = [];
const MAX_LOGS = 100;

export function addLog(box: blessed.Widgets.BoxElement, message: string): void {
  const time = new Date().toLocaleTimeString('en-GB', { hour12: false });
  const line = `{gray-fg}[${time}]{/gray-fg} ${message}`;
  logBuffer.push(line);

  if (logBuffer.length > MAX_LOGS) {
    logBuffer.shift();
  }

  box.setContent(logBuffer.join('\n'));
  (box as unknown as { scrollTo: (n: number) => void }).scrollTo(logBuffer.length);
}
