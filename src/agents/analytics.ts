import logger from '../utils/logger.js';
import { getRecentPublishedPosts, insertAnalytics, getPostAnalytics } from '../services/supabase.js';

/**
 * Agent 6: Analytics
 */
export async function runAnalytics(): Promise<void> {
  const log = logger.child({ agent: 'analytics' });

  try {
    log.info('Starting analytics collection');

    const recentPosts = await getRecentPublishedPosts(7);
    log.info({ postCount: recentPosts.length }, 'Found recent published posts');

    let collected = 0;
    let skipped = 0;

    for (const post of recentPosts) {
      const existingAnalytics = await getPostAnalytics(post.id);
      const today = new Date().toISOString().split('T')[0];
      const hasToday = existingAnalytics.some(
        (a) => a.collected_at.split('T')[0] === today
      );

      if (hasToday) {
        skipped++;
        continue;
      }

      for (const platform of post.platforms) {
        const latePostId = post.late_post_ids[platform];

        if (!latePostId) continue;

        try {
          await insertAnalytics({
            post_id: post.id,
            platform,
            likes: 0,
            comments: 0,
            shares: 0,
            reach: 0,
            impressions: 0,
          });
          collected++;
        } catch (err) {
          log.error({ err, postId: post.id, platform }, 'Failed to collect analytics for post');
        }
      }
    }

    log.info(
      { collected, skipped, totalPosts: recentPosts.length },
      'Analytics collection complete'
    );
  } catch (error) {
    log.error({ err: error }, 'Analytics agent failed');
  }
}
