import type blessed from 'blessed';
import type { Client } from '../../../types.js';

export function updateClientsPanel(box: blessed.Widgets.BoxElement, clients: Client[]): void {
  const lines: string[] = [];
  for (const client of clients) {
    const statusSymbol = client.status === 'active' ? '{green-fg}●{/green-fg}' : '{yellow-fg}○{/yellow-fg}';
    const statusLabel = client.status === 'active' ? 'A' : client.status === 'paused' ? 'P' : 'S';
    lines.push(`  ${statusSymbol} ${client.name.slice(0, 16).padEnd(16)} {gray-fg}${statusLabel}{/gray-fg}`);
  }

  if (lines.length === 0) {
    lines.push('  {gray-fg}No clients found{/gray-fg}');
    lines.push('  {gray-fg}Run: zenith client add{/gray-fg}');
  }

  box.setContent(lines.join('\n'));
}
