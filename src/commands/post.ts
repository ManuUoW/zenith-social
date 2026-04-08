import { Command } from 'commander';
import { input, select } from '@inquirer/prompts';
import { C } from '../ui/colors.js';
import { spin, succeed, fail } from '../ui/spinner.js';
import { makeTable } from '../ui/table.js';
import { loadEnv } from '../utils/env.js';
import { truncate } from '../utils/helpers.js';

const PIPELINE_STAGES = ['intake', 'editing', 'captioning', 'preview', 'approved', 'scheduled', 'published'];

function renderPipeline(currentStatus: string): string {
  const stages = ['Intake', 'Editor', 'Caption', 'Preview', 'Publisher'];
  const statusMap: Record<string, number> = {
    intake: 0,
    editing: 1,
    captioning: 2,
    preview: 3,
    approved: 4,
    scheduled: 4,
    published: 5,
    failed: -1,
  };

  const currentIdx = statusMap[currentStatus] ?? -1;

  return stages.map((stage, i) => {
    const done = i < currentIdx;
    const current = i === currentIdx;
    const symbol = done ? C.success('●') : current ? C.warning('●') : C.dim('○');
    const label = done ? C.success(stage) : current ? C.warning(stage) : C.dim(stage);
    const connector = i < stages.length - 1 ? C.dim(' ── ') : '';
    return `${symbol} ${label}${connector}`;
  }).join('');
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'intake': return C.secondary(status);
    case 'editing': return C.primary(status);
    case 'captioning': return C.primary(status);
    case 'preview': return C.warning(status);
    case 'approved': return C.success(status);
    case 'scheduled': return C.success(status);
    case 'published': return C.success(status);
    case 'failed': return C.error(status);
    default: return C.dim(status);
  }
}

export function postCommand(): Command {
  const cmd = new Command('post');
  cmd.description('Manage posts');

  cmd
    .command('queue')
    .description('Manually queue a post for a client')
    .action(async () => {
      try {
        loadEnv();
        console.log(C.header('\n  Queue Post\n'));

        const clientName = await input({ message: 'Client name:', validate: (v) => !!v || 'Required' });
        const photoUrl = await input({
          message: 'Photo URL (direct link to image):',
          validate: (v) => v.startsWith('http') || 'Must be a valid URL',
        });

        const spinner = spin('Creating post...');

        const { getClientByName, createPost } = await import('../services/supabase.js');
        const client = await getClientByName(clientName);

        if (!client) {
          fail(spinner, `Client not found: ${clientName}`);
          process.exit(1);
        }

        const post = await createPost({
          client_id: client.id,
          original_photo_url: photoUrl,
          platforms: client.platforms,
        });

        succeed(spinner, `Post queued: ${post.id}`);
        console.log(C.dim(`\n  Starting pipeline for ${client.name}...`));

        const { runEditor } = await import('../agents/editor.js');
        runEditor({ postId: post.id }).catch((err) => {
          console.error(C.error('Pipeline error: ' + String(err)));
        });

        console.log(C.success('  Pipeline started. Use zenith post inspect ' + post.id + ' to track progress.\n'));
      } catch (err) {
        console.error(C.error('\nFailed to queue post: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('list')
    .description('List posts')
    .option('--client <name>', 'Filter by client name')
    .option('--status <status>', 'Filter by status')
    .action(async (opts: { client?: string; status?: string }) => {
      try {
        loadEnv();
        const spinner = spin('Fetching posts...');

        let clientId: string | undefined;
        if (opts.client) {
          const { getClientByName } = await import('../services/supabase.js');
          const client = await getClientByName(opts.client);
          if (!client) {
            fail(spinner, `Client not found: ${opts.client}`);
            process.exit(1);
          }
          clientId = client.id;
        }

        const { getAllPosts, getAllClients } = await import('../services/supabase.js');
        const [posts, clients] = await Promise.all([
          getAllPosts({ client_id: clientId, status: opts.status }),
          getAllClients(),
        ]);

        spinner.stop();

        if (posts.length === 0) {
          console.log(C.dim('\n  No posts found.\n'));
          return;
        }

        const clientMap = new Map(clients.map((c) => [c.id, c.name]));
        const table = makeTable(
          ['ID', 'Client', 'Status', 'Platforms', 'Created', 'Error'],
          [10, 18, 12, 22, 14, 20]
        );

        for (const post of posts.slice(0, 50)) {
          table.push([
            post.id.slice(0, 8),
            (clientMap.get(post.client_id) || 'Unknown').slice(0, 16),
            getStatusColor(post.status),
            post.platforms.join(', '),
            new Date(post.created_at).toLocaleDateString(),
            post.error ? C.error(truncate(post.error, 18)) : '',
          ]);
        }

        console.log('\n' + table.toString() + '\n');
      } catch (err) {
        console.error(C.error('\nFailed to list posts: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('inspect <postId>')
    .description('Inspect a post in detail')
    .action(async (postId: string) => {
      try {
        loadEnv();
        const spinner = spin('Loading post...');

        const { getPost, getClientById } = await import('../services/supabase.js');
        const post = await getPost(postId);

        if (!post) {
          fail(spinner, `Post not found: ${postId}`);
          process.exit(1);
        }

        const client = await getClientById(post.client_id);
        spinner.stop();

        console.log('\n' + C.header(`  Post ${post.id.slice(0, 8)}`));
        console.log('');
        console.log('  ' + renderPipeline(post.status));
        console.log('');
        console.log(C.label('  Client:     ') + C.value(client?.name || post.client_id));
        console.log(C.label('  Status:     ') + getStatusColor(post.status));
        console.log(C.label('  Platforms:  ') + C.value(post.platforms.join(', ')));
        console.log(C.label('  Created:    ') + C.dim(new Date(post.created_at).toLocaleString()));
        console.log(C.label('  Updated:    ') + C.dim(new Date(post.updated_at).toLocaleString()));

        if (post.original_photo_url) {
          console.log(C.label('  Original:   ') + C.dim(truncate(post.original_photo_url, 60)));
        }
        if (post.edited_photo_url) {
          console.log(C.label('  Edited:     ') + C.dim(truncate(post.edited_photo_url, 60)));
        }
        if (post.published_at) {
          console.log(C.label('  Published:  ') + C.dim(new Date(post.published_at).toLocaleString()));
        }
        if (post.error) {
          console.log(C.label('  Error:      ') + C.error(post.error));
        }

        if (Object.keys(post.captions).length > 0) {
          console.log('\n' + C.header('  Captions') + '\n');
          for (const [platform, caption] of Object.entries(post.captions)) {
            console.log(C.primary(`  ${platform.charAt(0).toUpperCase() + platform.slice(1)}:`));
            console.log(C.dim('  ' + truncate(caption, 200)));
            const tags = post.hashtags[platform];
            if (tags && tags.length > 0) {
              console.log(C.dim('  ' + tags.slice(0, 5).join(' ') + (tags.length > 5 ? '...' : '')));
            }
            console.log('');
          }
        }

        console.log('');
      } catch (err) {
        console.error(C.error('\nFailed to inspect post: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('approve <postId>')
    .description('Approve a post for publishing')
    .action(async (postId: string) => {
      try {
        loadEnv();
        const spinner = spin('Approving post...');

        const { updatePostStatus } = await import('../services/supabase.js');
        await updatePostStatus(postId, 'approved');

        succeed(spinner, 'Post approved — triggering publisher...');

        const { runPublisher } = await import('../agents/publisher.js');
        await runPublisher({ postId });

        console.log(C.success('  Post published.\n'));
      } catch (err) {
        console.error(C.error('\nFailed to approve post: ' + String(err)));
        process.exit(1);
      }
    });

  cmd
    .command('redo <postId>')
    .description('Redo captions for a post')
    .action(async (postId: string) => {
      try {
        loadEnv();
        const spinner = spin('Resetting post for re-captioning...');

        const { updatePostStatus } = await import('../services/supabase.js');
        await updatePostStatus(postId, 'captioning', { captions: {}, hashtags: {} });

        succeed(spinner, 'Post reset — running caption agent...');

        const { runCaption } = await import('../agents/caption.js');
        await runCaption({ postId });

        console.log(C.success('  Captions regenerated.\n'));
      } catch (err) {
        console.error(C.error('\nFailed to redo post: ' + String(err)));
        process.exit(1);
      }
    });

  return cmd;
}
