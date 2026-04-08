import type blessed from 'blessed';

export function updateMetricsPanel(
  box: blessed.Widgets.BoxElement,
  analytics: { likes: number; comments: number; shares: number; reach: number }
): void {
  const lines = [
    '',
    `  {cyan-fg}Likes:{/cyan-fg}    ${analytics.likes.toLocaleString()}`,
    `  {cyan-fg}Comments:{/cyan-fg} ${analytics.comments.toLocaleString()}`,
    `  {cyan-fg}Shares:{/cyan-fg}   ${analytics.shares.toLocaleString()}`,
    `  {cyan-fg}Reach:{/cyan-fg}    ${analytics.reach.toLocaleString()}`,
    '',
    `  {gray-fg}Today's stats{/gray-fg}`,
  ];

  box.setContent(lines.join('\n'));
}
