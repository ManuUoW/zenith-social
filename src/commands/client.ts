import { Command } from 'commander';
import { input, select, checkbox, confirm } from '@inquirer/prompts';
import { C } from '../ui/colors.js';
import { spin, succeed, fail } from '../ui/spinner.js';
import { makeTable } from '../ui/table.js';
import { loadEnv } from '../utils/env.js';

export function clientCommand(): Command {
  const cmd = new Command('client');
  cmd.description('Manage clients');

  cmd
    .command('add')
    .description('Add a new client')
    .action(async () => {
      try {
        loadEnv();
        console.log(C.header('\n  Add New Client\n'));

        const name = await input({ message: 'Business name:', validate: (v) => !!v || 'Required' });
        const contactName = await input({ message: 'Contact name:', validate: (v) => !!v || 'Required' });
        const whatsappNumber = await input({
          message: 'WhatsApp number (+350...):',
          validate: (v) => v.startsWith('+') || 'Must start with +'
        });
        const plan = await select({
          message: 'Plan:',
          choices: [
            { name: 'Starter', value: 'starter' },
            { name: 'Growth', value: 'growth' },
            { name: 'Premium', value: 'premium' },
          ],
        });
        const platforms = await checkbox({
          message: 'Platforms:',
          choices: [
            { name: 'Instagram', value: 'instagram', checked: true },
            { name: 'Facebook', value: 'facebook' },
            { name: 'Twitter/X', value: 'twitter' },
            { name: 'LinkedIn', value: 'linkedin' },
          ],
        });
        const postsPerMonth = parseInt(await input({ message: 'Posts per month:', default: '12' }), 10);
        const monthlyFee = parseFloat(await input({ message: 'Monthly fee (€):', default: '299' }));
        const notes = await input({ message: 'Notes (optional):', default: '' });

        console.log(C.header('\n  Brand Voice\n'));
        const tone = await select({
          message: 'Tone:',
          choices: [
            { name: 'Professional', value: 'professional' },
            { name: 'Casual', value: 'casual' },
            { name: 'Fun', value: 'fun' },
            { name: 'Inspirational', value: 'inspirational' },
          ],
        });
        const industry = await input({ message: 'Industry:', validate: (v) => !!v || 'Required' });
        const audience = await input({ message: 'Target audience:', default: 'general audience' });
        const language = await select({
          message: 'Language:',
          choices: [
            { name: 'English', value: 'en' },
            { name: 'Spanish', value: 'es' },
            { name: 'Both', value: 'both' },
          ],
        });
        const customInstructions = await input({ message: 'Custom instructions (optional):', default: '' });

        const spinner = spin('Creating client...');

        const { createClient, createBrandVoice } = await import('../services/supabase.js');

        const client = await createClient({
          name,
          contact_name: contactName,
          whatsapp_number: whatsappNumber,
          plan,
          platforms,
          posts_per_month: postsPerMonth,
          monthly_fee: monthlyFee,
          notes,
        });

        await createBrandVoice({
          client_id: client.id,
          tone,
          industry,
          audience,
          language,
          hashtag_sets: [],
          keywords: [],
          custom_instructions: customInstructions,
        });

        succeed(spinner, `Client created: ${client.name} (ID: ${client.id})`);
        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to add client: ' + String(err)));
        console.error(C.dim('  Run `zenith init` to configure your environment'));
        process.exit(1);
      }
    });

  cmd
    .command('list')
    .description('List all clients')
    .action(async () => {
      try {
        loadEnv();
        const spinner = spin('Fetching clients...');

        const { getAllClients } = await import('../services/supabase.js');
        const clients = await getAllClients();

        spinner.stop();

        if (clients.length === 0) {
          console.log(C.dim('\n  No clients found. Add one with: zenith client add\n'));
          return;
        }

        const table = makeTable(
          ['Name', 'Plan', 'Platforms', 'Posts/mo', 'Fee', 'Status'],
          [22, 10, 22, 9, 8, 10]
        );

        for (const client of clients) {
          const statusColored =
            client.status === 'active' ? C.success(client.status)
            : client.status === 'paused' ? C.warning(client.status)
            : C.secondary(client.status);

          table.push([
            client.name,
            client.plan,
            client.platforms.join(', '),
            client.posts_per_month.toString(),
            `€${client.monthly_fee}`,
            statusColored,
          ]);
        }

        console.log('\n' + table.toString() + '\n');
      } catch (err) {
        console.error(C.error('\nFailed to list clients: ' + String(err)));
        console.error(C.dim('  Run `zenith init` to configure your environment'));
        process.exit(1);
      }
    });

  cmd
    .command('show <name>')
    .description('Show full client details')
    .action(async (name: string) => {
      try {
        loadEnv();
        const spinner = spin(`Looking up ${name}...`);

        const { getClientByName, getBrandVoice, getAllPosts } = await import('../services/supabase.js');
        const client = await getClientByName(name);

        if (!client) {
          fail(spinner, `Client not found: ${name}`);
          process.exit(1);
        }

        spinner.stop();

        console.log('\n' + C.header(`  ${client.name}`) + '\n');
        console.log(C.label('  ID:          ') + C.value(client.id));
        console.log(C.label('  Contact:     ') + C.value(client.contact_name));
        console.log(C.label('  WhatsApp:    ') + C.value(client.whatsapp_number));
        console.log(C.label('  Plan:        ') + C.value(client.plan));
        console.log(C.label('  Platforms:   ') + C.value(client.platforms.join(', ')));
        console.log(C.label('  Posts/mo:    ') + C.value(client.posts_per_month.toString()));
        console.log(C.label('  Fee:         ') + C.value(`€${client.monthly_fee}`));
        console.log(C.label('  Status:      ') + (
          client.status === 'active' ? C.success(client.status)
          : client.status === 'paused' ? C.warning(client.status)
          : C.secondary(client.status)
        ));
        if (client.notes) {
          console.log(C.label('  Notes:       ') + C.dim(client.notes));
        }

        const brandVoice = await getBrandVoice(client.id);
        if (brandVoice) {
          console.log('\n' + C.header('  Brand Voice') + '\n');
          console.log(C.label('  Tone:        ') + C.value(brandVoice.tone));
          console.log(C.label('  Industry:    ') + C.value(brandVoice.industry));
          console.log(C.label('  Audience:    ') + C.value(brandVoice.audience));
          console.log(C.label('  Language:    ') + C.value(brandVoice.language));
          if (brandVoice.custom_instructions) {
            console.log(C.label('  Instructions:') + C.dim(brandVoice.custom_instructions));
          }
        }

        const posts = await getAllPosts({ client_id: client.id });
        const recent = posts.slice(0, 5);

        if (recent.length > 0) {
          console.log('\n' + C.header('  Recent Posts') + '\n');
          const table = makeTable(['ID', 'Status', 'Platforms', 'Created'], [10, 12, 22, 22]);
          for (const post of recent) {
            table.push([
              post.id.slice(0, 8),
              post.status,
              post.platforms.join(', '),
              new Date(post.created_at).toLocaleDateString(),
            ]);
          }
          console.log(table.toString());
        }

        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to show client: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('remove <name>')
    .description('Remove (pause) a client')
    .option('--hard', 'Hard delete from database')
    .action(async (name: string, opts: { hard?: boolean }) => {
      try {
        loadEnv();
        const { getClientByName, updateClient } = await import('../services/supabase.js');

        const client = await getClientByName(name);
        if (!client) {
          console.error(C.error(`Client not found: ${name}`));
          process.exit(1);
        }

        const confirmed = await confirm({
          message: opts.hard
            ? `Permanently delete ${client.name}? This cannot be undone.`
            : `Pause ${client.name}? They can be reactivated later.`,
          default: false,
        });

        if (!confirmed) {
          console.log(C.dim('  Cancelled.'));
          return;
        }

        const spinner = spin(opts.hard ? 'Deleting...' : 'Pausing...');

        if (opts.hard) {
          const db = (await import('../db.js')).getSupabase();
          await db.from('clients').delete().eq('id', client.id);
          succeed(spinner, `${client.name} deleted`);
        } else {
          await updateClient(client.id, { status: 'paused' });
          succeed(spinner, `${client.name} paused`);
        }
        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to remove client: ' + String(err)));
        process.exit(1);
      }
    });

  return cmd;
}
