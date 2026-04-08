import { loadConfig } from '../config.js';
import logger from '../utils/logger.js';
import { getPost, updatePostStatus, getClientById } from '../services/supabase.js';
import { getAccounts, uploadMedia, schedulePost } from '../services/late.js';
import { sendText } from '../services/whatsapp.js';
import { getOptimalPostTime } from '../utils/helpers.js';

/**
 * Agent 5: Publisher
 */
export async function runPublisher(params: { postId: string }): Promise<void> {
  const { postId } = params;
  const log = logger.child({ agent: 'publisher', postId });

  try {
    const post = await getPost(postId);
    if (!post) {
      log.error('Post not found');
      return;
    }

    const client = await getClientById(post.client_id);
    if (!client) {
      log.error('Client not found');
      await updatePostStatus(postId, 'failed', { error: 'Client not found' });
      return;
    }

    if (!client.late_profile_id) {
      log.error('Client has no Late.dev profile');
      await updatePostStatus(postId, 'failed', {
        error: 'No Late.dev profile configured for client',
      });

      const config = loadConfig();
      await sendText(
        config.ownerWhatsapp,
        `⚠️ Cannot publish for ${client.name} — no Late.dev profile configured.`
      );
      return;
    }

    await updatePostStatus(postId, 'scheduled');

    const accounts = await getAccounts(client.late_profile_id);
    log.info(
      { accountCount: accounts.length, platforms: accounts.map((a) => a.platform) },
      'Retrieved Late.dev accounts'
    );

    const photoUrl = post.edited_photo_url || post.original_photo_url;
    let mediaUrl: string | undefined;

    if (photoUrl) {
      log.info('Uploading media to Late.dev');
      const photoRes = await fetch(photoUrl);
      if (photoRes.ok) {
        const arrayBuffer = await photoRes.arrayBuffer();
        const photoBuffer = Buffer.from(arrayBuffer);
        mediaUrl = await uploadMedia(photoBuffer, `post-${postId}.jpg`);
      } else {
        log.warn('Could not download photo for Late.dev upload, posting without media');
      }
    }

    const latePostIds: Record<string, string> = {};
    const publishedPlatforms: string[] = [];
    const failedPlatforms: string[] = [];

    for (const platform of post.platforms) {
      const account = accounts.find((a) => a.platform === platform);
      if (!account) {
        log.warn({ platform }, 'No connected account for platform, skipping');
        failedPlatforms.push(platform);
        continue;
      }

      const caption = post.captions[platform] || '';
      const hashtags = post.hashtags[platform] || [];
      const fullText = hashtags.length > 0
        ? `${caption}\n\n${hashtags.join(' ')}`
        : caption;

      try {
        const optimalTime = getOptimalPostTime(platform);
        const result = await schedulePost({
          platforms: [{ platform, accountId: account.id }],
          text: fullText,
          mediaUrl,
          scheduledFor: optimalTime.toISOString(),
        });

        latePostIds[platform] = result.id;
        publishedPlatforms.push(platform);
        log.info({ platform, latePostId: result.id }, 'Post scheduled on platform');
      } catch (err) {
        log.error({ err, platform }, 'Failed to publish on platform');
        failedPlatforms.push(platform);
      }
    }

    const now = new Date().toISOString();
    if (publishedPlatforms.length > 0) {
      await updatePostStatus(postId, 'published', {
        late_post_ids: latePostIds,
        published_at: now,
      });

      const config = loadConfig();
      const platformList = publishedPlatforms.map((p) => p.toUpperCase()).join('/');
      let message = `✅ Published ${publishedPlatforms.length} posts for *${client.name}* on ${platformList}`;

      if (failedPlatforms.length > 0) {
        message += `\n⚠️ Failed on: ${failedPlatforms.join(', ')}`;
      }

      await sendText(config.ownerWhatsapp, message);
      log.info({ publishedPlatforms, failedPlatforms }, 'Publishing complete');
    } else {
      await updatePostStatus(postId, 'failed', {
        error: `All platforms failed: ${failedPlatforms.join(', ')}`,
      });

      const config = loadConfig();
      await sendText(
        config.ownerWhatsapp,
        `❌ Failed to publish for *${client.name}*. No platforms succeeded.`
      );
    }
  } catch (error) {
    log.error({ err: error }, 'Publisher agent failed');
    await updatePostStatus(postId, 'failed', {
      error: error instanceof Error ? error.message : 'Publisher failed',
    }).catch(() => {});
  }
}
