import cron from 'node-cron';
import logger from '../utils/logger.js';
import { runAnalytics } from '../agents/analytics.js';
import { runReporter } from '../agents/reporter.js';
import { getStalledPosts } from '../services/supabase.js';
import { runEditor } from '../agents/editor.js';
import { runCaption } from '../agents/caption.js';
import type { PostStatus } from '../types.js';

/**
 * Initialize all cron jobs
 */
export function startCronJobs(): void {
  const log = logger.child({ module: 'scheduler' });

  // Analytics collection — every day at midnight
  cron.schedule('0 0 * * *', async () => {
    log.info('Cron: Running daily analytics collection');
    try {
      await runAnalytics();
    } catch (err) {
      log.error({ err }, 'Cron: Analytics collection failed');
    }
  });

  // Weekly reports — every Monday at 9am
  cron.schedule('0 9 * * 1', async () => {
    log.info('Cron: Running weekly report generation');
    try {
      await runReporter();
    } catch (err) {
      log.error({ err }, 'Cron: Report generation failed');
    }
  });

  // Stalled post recovery — every 6 hours
  cron.schedule('0 */6 * * *', async () => {
    log.info('Cron: Checking for stalled posts');
    try {
      await retryStalledPosts();
    } catch (err) {
      log.error({ err }, 'Cron: Stalled post recovery failed');
    }
  });

  log.info('Scheduler initialized with 3 cron jobs');
}

async function retryStalledPosts(): Promise<void> {
  const log = logger.child({ module: 'scheduler', task: 'stalled-recovery' });

  const stalledPosts = await getStalledPosts(60);
  log.info({ count: stalledPosts.length }, 'Found stalled posts');

  for (const post of stalledPosts) {
    const status = post.status as PostStatus;

    log.info(
      { postId: post.id, status, updatedAt: post.updated_at },
      'Retrying stalled post'
    );

    try {
      switch (status) {
        case 'intake':
        case 'editing':
          await runEditor({ postId: post.id });
          break;

        case 'captioning':
          await runCaption({ postId: post.id });
          break;

        default:
          log.warn({ postId: post.id, status }, 'Stalled post in unexpected state');
      }
    } catch (err) {
      log.error({ err, postId: post.id }, 'Failed to retry stalled post');
    }
  }
}
