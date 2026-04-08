import blessed from 'blessed';
import { fetchDashboardData } from './data.js';
import { updateClientsPanel } from './panels/clients.js';
import { updateQueuePanel } from './panels/queue.js';
import { updateMetricsPanel } from './panels/metrics.js';
import { addLog } from './panels/logs.js';

export async function launchDashboard(): Promise<void> {
  const screen = blessed.screen({
    smartCSR: true,
    title: 'ZENITH Dashboard',
    fullUnicode: true,
  });

  // Title bar
  const titleBar = blessed.box({
    top: 0,
    left: 0,
    width: '100%',
    height: 1,
    content: ' {cyan-fg}{bold}ZENITH{/bold}{/cyan-fg} | Loading...',
    tags: true,
    style: { bg: 'black', fg: 'white' },
  });
  screen.append(titleBar);

  // Left panel: Clients
  const clientsBox = blessed.box({
    top: 1,
    left: 0,
    width: '25%',
    height: '70%',
    label: ' {cyan-fg}CLIENTS{/cyan-fg} ',
    tags: true,
    border: { type: 'line' },
    style: { border: { fg: 'cyan' } },
    scrollable: true,
    alwaysScroll: true,
    keys: true,
    vi: true,
    content: '  Loading...',
  });
  screen.append(clientsBox);

  // Center panel: Post Queue
  const queueBox = blessed.box({
    top: 1,
    left: '25%',
    width: '50%',
    height: '70%',
    label: ' {cyan-fg}POST QUEUE{/cyan-fg} ',
    tags: true,
    border: { type: 'line' },
    style: { border: { fg: 'cyan' } },
    scrollable: true,
    content: '  Loading...',
  });
  screen.append(queueBox);

  // Right panel: Metrics
  const metricsBox = blessed.box({
    top: 1,
    left: '75%',
    width: '25%',
    height: '70%',
    label: ' {cyan-fg}METRICS{/cyan-fg} ',
    tags: true,
    border: { type: 'line' },
    style: { border: { fg: 'cyan' } },
    content: '  Loading...',
  });
  screen.append(metricsBox);

  // Bottom panel: Logs
  const logsBox = blessed.box({
    top: '70%',
    left: 0,
    width: '100%',
    height: '30%',
    label: ' {cyan-fg}LOGS{/cyan-fg} ',
    tags: true,
    border: { type: 'line' },
    style: { border: { fg: 'gray' } },
    scrollable: true,
    alwaysScroll: true,
    content: '',
  });
  screen.append(logsBox);

  // Status bar
  const statusBar = blessed.box({
    bottom: 0,
    left: 0,
    width: '100%',
    height: 1,
    content: ' {gray-fg}Q{/gray-fg} quit  {gray-fg}R{/gray-fg} refresh  {gray-fg}↑↓{/gray-fg} scroll clients',
    tags: true,
    style: { bg: 'black', fg: 'gray' },
  });
  screen.append(statusBar);

  async function refresh(): Promise<void> {
    try {
      addLog(logsBox, 'Refreshing dashboard data...');
      const data = await fetchDashboardData();

      const activeCount = data.clients.filter((c) => c.status === 'active').length;
      titleBar.setContent(
        ` {cyan-fg}{bold}ZENITH{/bold}{/cyan-fg} | Active: ${activeCount} | Queued: ${data.queue.length} | Published Today: ${data.publishedToday}`
      );

      updateClientsPanel(clientsBox, data.clients);
      updateQueuePanel(queueBox, data.queue, data.clients);
      updateMetricsPanel(metricsBox, data.analytics);

      addLog(logsBox, `Updated — ${data.clients.length} clients, ${data.queue.length} in queue`);
      screen.render();
    } catch (err) {
      addLog(logsBox, `Error: ${String(err)}`);
      screen.render();
    }
  }

  screen.key(['q', 'Q', 'C-c'], () => {
    screen.destroy();
    process.exit(0);
  });

  screen.key(['r', 'R'], () => {
    void refresh();
  });

  clientsBox.key(['up', 'k'], () => {
    clientsBox.scroll(-1);
    screen.render();
  });

  clientsBox.key(['down', 'j'], () => {
    clientsBox.scroll(1);
    screen.render();
  });

  // Initial load
  await refresh();

  // Auto-refresh every 10 seconds
  const interval = setInterval(() => {
    void refresh();
  }, 10000);

  screen.on('destroy', () => {
    clearInterval(interval);
  });

  screen.render();

  // Keep alive
  await new Promise<void>((resolve) => {
    screen.on('destroy', resolve);
  });
}
