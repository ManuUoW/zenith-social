import { Command } from 'commander';
import { C } from '../ui/colors.js';
import { spin, succeed, fail } from '../ui/spinner.js';
import { makeTable } from '../ui/table.js';
import { loadEnv } from '../utils/env.js';
import { getWeekStart, getWeekEnd } from '../utils/helpers.js';

export function analyticsCommand(): Command {
  const cmd = new Command('analytics');
  cmd.description('View and collect analytics');

  cmd
    .command('show')
    .description('Show analytics summary')
    .option('--client <name>', 'Filter by client name')
    .option('--days <n>', 'Number of days to look back', '7')
    .action(async (opts: { client?: string; days: string }) => {
      try {
        loadEnv();
        const days = parseInt(opts.days, 10);
        const spinner = spin('Fetching analytics...');

        const since = new Date();
        since.setDate(since.getDate() - days);

        const { getAllClients, getClientByName, getAllPosts } = await import('../services/supabase.js');
        const { getSupabase } = await import('../db.js');

        let clients;
        if (opts.client) {
          const c = await getClientByName(opts.client);
          if (!c) {
            fail(spinner, `Client not found: ${opts.client}`);
            process.exit(1);
          }
          clients = [c];
        } else {
          clients = await getAllClients();
        }

        const db = getSupabase();
        const analyticsResult = await db
          .from('analytics')
          .select('*, posts!inner(client_id)')
          .gte('collected_at', since.toISOString());

        spinner.stop();

        const analytics = (analyticsResult.data || []) as Array<{
          likes: number;
          comments: number;
          shares: number;
          reach: number;
          platform: string;
          posts: { client_id: string };
        }>;

        const table = makeTable(
          ['Client', 'Platform', 'Likes', 'Comments', 'Shares', 'Reach'],
          [20, 14, 8, 10, 8, 10]
        );

        for (const client of clients) {
          const clientAnalytics = analytics.filter(
            (a) => a.posts?.client_id === client.id
          );

          if (clientAnalytics.length === 0) {
            table.push([client.name, C.dim('—'), '0', '0', '0', '0']);
            continue;
          }

          // Group by platform
          const byPlatform = new Map<string, { likes: number; comments: number; shares: number; reach: number }>();
          for (const a of clientAnalytics) {
            const existing = byPlatform.get(a.platform) || { likes: 0, comments: 0, shares: 0, reach: 0 };
            byPlatform.set(a.platform, {
              likes: existing.likes + a.likes,
              comments: existing.comments + a.comments,
              shares: existing.shares + a.shares,
              reach: existing.reach + a.reach,
            });
          }

          for (const [platform, totals] of byPlatform) {
            table.push([
              client.name,
              platform,
              totals.likes.toString(),
              totals.comments.toString(),
              totals.shares.toString(),
              totals.reach.toString(),
            ]);
          }
        }

        console.log('\n' + C.header(`  Analytics (last ${days} days)\n`));
        console.log(table.toString() + '\n');
      } catch (err) {
        console.error(C.error('\nFailed to show analytics: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('collect')
    .description('Collect analytics for recent published posts')
    .action(async () => {
      try {
        loadEnv();
        const spinner = spin('Running analytics collection...');

        const { runAnalytics } = await import('../agents/analytics.js');
        await runAnalytics();

        succeed(spinner, 'Analytics collection complete');
        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to collect analytics: ' + String(err)));
        process.exit(1);
      }
    });

  return cmd;
}
