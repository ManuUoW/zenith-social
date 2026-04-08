import { Command } from 'commander';
import { C } from '../ui/colors.js';
import { spin, succeed, fail } from '../ui/spinner.js';
import { loadEnv } from '../utils/env.js';

export function reportCommand(): Command {
  const cmd = new Command('report');
  cmd.description('Generate and send weekly reports');

  cmd
    .command('generate')
    .description('Generate weekly reports')
    .option('--client <name>', 'Generate for specific client only')
    .action(async (opts: { client?: string }) => {
      try {
        loadEnv();

        if (opts.client) {
          const spinner = spin(`Generating report for ${opts.client}...`);

          const { getClientByName } = await import('../services/supabase.js');
          const { generateClientReport } = await import('../agents/reporter.js');
          const { getWeekStart, getWeekEnd } = await import('../utils/helpers.js');

          const client = await getClientByName(opts.client);
          if (!client) {
            fail(spinner, `Client not found: ${opts.client}`);
            process.exit(1);
          }

          const weekEnd = getWeekEnd(new Date(Date.now() - 86400000));
          const weekStart = getWeekStart(weekEnd);

          await generateClientReport(
            client.id,
            client.name,
            client.whatsapp_number,
            weekStart,
            weekEnd
          );

          succeed(spinner, `Report generated for ${client.name}`);
        } else {
          const spinner = spin('Generating reports for all active clients...');

          const { runReporter } = await import('../agents/reporter.js');
          await runReporter();

          succeed(spinner, 'Reports generated for all clients');
        }

        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to generate report: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('send')
    .description('Send most recent report via WhatsApp')
    .option('--client <name>', 'Send for specific client only')
    .action(async (opts: { client?: string }) => {
      try {
        loadEnv();

        const { getAllClients, getClientByName, getLatestReport } = await import('../services/supabase.js');
        const { sendText } = await import('../services/whatsapp.js');
        const { truncate } = await import('../utils/helpers.js');

        let clients;
        if (opts.client) {
          const c = await getClientByName(opts.client);
          if (!c) {
            console.error(C.error(`Client not found: ${opts.client}`));
            process.exit(1);
          }
          clients = [c];
        } else {
          clients = await getAllClients();
        }

        for (const client of clients) {
          const spinner = spin(`Sending report to ${client.name}...`);

          try {
            const report = await getLatestReport(client.id);
            if (!report) {
              fail(spinner, `No report found for ${client.name}`);
              continue;
            }

            const data = report.report_data;
            const message = [
              `📊 *Weekly Report — ${data.client_name}*`,
              `📅 ${data.week_start} to ${data.week_end}`,
              '',
              `📈 ${data.total_posts} posts published`,
              `❤️ ${data.total_engagement.likes} likes | 💬 ${data.total_engagement.comments} comments | 🔄 ${data.total_engagement.shares} shares`,
              `👀 ${data.total_engagement.reach} reach`,
              '',
              `💡 *Insight:* ${truncate(data.ai_insights, 400)}`,
            ].join('\n');

            await sendText(client.whatsapp_number, message);
            succeed(spinner, `Report sent to ${client.name}`);
          } catch (err) {
            fail(spinner, `Failed to send report to ${client.name}: ${String(err)}`);
          }
        }

        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to send reports: ' + String(err)));
        process.exit(1);
      }
    });

  return cmd;
}
