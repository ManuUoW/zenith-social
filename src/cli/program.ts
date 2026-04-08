import { Command } from 'commander';
import { printBanner } from '../ui/banner.js';
import { runInit } from '../commands/init.js';
import { clientCommand } from '../commands/client.js';
import { postCommand } from '../commands/post.js';
import { pipelineCommand } from '../commands/pipeline.js';
import { analyticsCommand } from '../commands/analytics.js';
import { reportCommand } from '../commands/report.js';
import { runDashboard } from '../commands/dashboard.js';
import { runDoctor } from '../commands/doctor.js';

const program = new Command();

program
  .name('zenith')
  .description('Autonomous social media platform for AI-powered agencies')
  .version('1.0.0')
  .hook('preAction', (cmd) => {
    // Show banner for top-level commands (not for --help)
    const name = cmd.name();
    if (name !== 'init' && name !== 'dashboard') {
      // Suppress banner for subcommands to keep output clean
    }
  });

program
  .command('init')
  .description('Interactive setup wizard — configure API keys and env vars')
  .action(runInit);

program.addCommand(clientCommand());
program.addCommand(postCommand());
program.addCommand(pipelineCommand());
program.addCommand(analyticsCommand());
program.addCommand(reportCommand());

program
  .command('dashboard')
  .description('Open the live terminal dashboard')
  .action(runDashboard);

program
  .command('doctor')
  .description('Check health of all connected services')
  .action(runDoctor);

program.parse(process.argv);
