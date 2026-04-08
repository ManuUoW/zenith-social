import { Command } from 'commander';
import { execSync } from 'child_process';
import path from 'path';
import { C } from '../ui/colors.js';
import { spin, succeed, fail } from '../ui/spinner.js';
import { makeTable } from '../ui/table.js';
import { loadEnv } from '../utils/env.js';
import { pm2Start, pm2Stop, pm2Restart, pm2Status, pm2Logs } from '../utils/pm2.js';

function runPm2(args: string): string {
  try {
    return execSync(`pm2 ${args}`, { encoding: 'utf-8', stdio: 'pipe' });
  } catch (err: unknown) {
    const e = err as { stdout?: string; message?: string };
    return e.stdout || e.message || '';
  }
}

export function pipelineCommand(): Command {
  const cmd = new Command('pipeline');
  cmd.description('Manage the ZENITH server pipeline');

  cmd
    .command('start')
    .description('Start the ZENITH server')
    .action(async () => {
      try {
        const spinner = spin('Building project...');

        try {
          execSync('npm run build', {
            encoding: 'utf-8',
            stdio: 'pipe',
            cwd: process.cwd(),
          });
          succeed(spinner, 'Build complete');
        } catch (err: unknown) {
          const e = err as { stdout?: string; stderr?: string; message?: string };
          fail(spinner, 'Build failed');
          console.error(C.error((e.stderr || e.stdout || e.message || '').slice(0, 500)));
          process.exit(1);
        }

        const spinner2 = spin('Starting PM2...');
        try {
          const configPath = path.resolve(process.cwd(), 'ecosystem.config.cjs');
          await pm2Start(configPath);
          runPm2('save');
          succeed(spinner2, 'ZENITH server started');
          console.log('');
          console.log(C.dim('  Run ') + C.primary('zenith pipeline status') + C.dim(' to check status'));
          console.log('');
        } catch (err) {
          fail(spinner2, 'Failed to start PM2');
          console.error(C.error(String(err)));
          console.error(C.dim('  Make sure PM2 is installed: npm install -g pm2'));
          process.exit(1);
        }
      } catch (err) {
        console.error(C.error('\nFailed to start pipeline: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('stop')
    .description('Stop the ZENITH server')
    .action(async () => {
      try {
        const spinner = spin('Stopping server...');
        await pm2Stop('zenith-server');
        succeed(spinner, 'Server stopped');
        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to stop server: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('restart')
    .description('Restart the ZENITH server')
    .action(async () => {
      try {
        const spinner = spin('Restarting server...');
        await pm2Restart('zenith-server');
        succeed(spinner, 'Server restarted');
        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to restart server: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('status')
    .description('Show pipeline status')
    .action(async () => {
      try {
        loadEnv();
        const spinner = spin('Fetching status...');

        const pm2 = await pm2Status('zenith-server');

        let activeClients = 0;
        let queuedPosts = 0;
        let publishedToday = 0;

        try {
          const { getAllClients, getAllPosts } = await import('../services/supabase.js');
          const [clients, posts] = await Promise.all([
            getAllClients(),
            getAllPosts(),
          ]);

          activeClients = clients.filter((c) => c.status === 'active').length;
          queuedPosts = posts.filter((p) =>
            ['intake', 'editing', 'captioning', 'preview', 'approved', 'scheduled'].includes(p.status)
          ).length;

          const today = new Date();
          today.setHours(0, 0, 0, 0);
          publishedToday = posts.filter(
            (p) => p.status === 'published' && p.published_at && new Date(p.published_at) >= today
          ).length;
        } catch {
          // DB not available
        }

        spinner.stop();

        console.log('\n' + C.header('  Pipeline Status\n'));

        const serverStatus = pm2.status === 'online'
          ? C.success('● online')
          : pm2.status === 'not found'
          ? C.dim('○ not running')
          : C.error('● ' + pm2.status);

        console.log(C.label('  Server:    ') + serverStatus);
        if (pm2.status === 'online') {
          console.log(C.label('  PID:       ') + C.dim(String(pm2.pid)));
          console.log(C.label('  Memory:    ') + C.dim(pm2.memory));
          console.log(C.label('  CPU:       ') + C.dim(pm2.cpu));
          console.log(C.label('  Restarts:  ') + C.dim(String(pm2.restarts)));
        }

        console.log('');
        console.log(C.label('  Active clients:   ') + C.value(String(activeClients)));
        console.log(C.label('  Posts in queue:   ') + C.value(String(queuedPosts)));
        console.log(C.label('  Published today:  ') + C.value(String(publishedToday)));
        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to get status: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('logs')
    .description('Stream server logs')
    .option('--lines <n>', 'Number of lines to show', '50')
    .action(async (opts: { lines: string }) => {
      try {
        console.log(C.dim('\n  Streaming logs (Ctrl+C to stop)...\n'));
        await pm2Logs('zenith-server', parseInt(opts.lines, 10));
      } catch (err) {
        console.error(C.error('\nFailed to get logs: ' + String(err)));
        process.exit(1);
      }
    });

  return cmd;
}
