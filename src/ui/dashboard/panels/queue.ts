import type blessed from 'blessed';
import type { Post, Client } from '../../../types.js';

export function updateQueuePanel(
  box: blessed.Widgets.BoxElement,
  queue: Post[],
  clients: Client[]
): void {
  const lines: string[] = [];

  for (const post of queue.slice(0, 15)) {
    const client = clients.find((c) => c.id === post.client_id);
    const clientName = (client?.name || 'Unknown').slice(0, 12).padEnd(12);
    const id = post.id.slice(0, 8);
    const statusColor = getStatusColor(post.status);
    lines.push(`  {gray-fg}[${id}]{/gray-fg} ${clientName} ${statusColor}${post.status}{/${statusColor}}`);
  }

  if (lines.length === 0) {
    lines.push('  {gray-fg}No posts in queue{/gray-fg}');
  }

  box.setContent(lines.join('\n'));
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'intake': return 'blue-fg';
    case 'editing': return 'cyan-fg';
    case 'captioning': return 'cyan-fg';
    case 'preview': return 'yellow-fg';
    case 'approved': return 'green-fg';
    case 'scheduled': return 'magenta-fg';
    case 'published': return 'green-fg';
    case 'failed': return 'red-fg';
    default: return 'white-fg';
  }
}
