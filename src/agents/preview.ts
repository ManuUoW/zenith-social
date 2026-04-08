import { loadConfig } from '../config.js';
import logger from '../utils/logger.js';
import { getPost, updatePostStatus, getClientById } from '../services/supabase.js';
import { sendImage, sendButtons } from '../services/whatsapp.js';
import { truncate } from '../utils/helpers.js';

/**
 * Agent 4: Preview
 */
export async function runPreview(params: { postId: string }): Promise<void> {
  const { postId } = params;
  const log = logger.child({ agent: 'preview', postId });

  try {
    const post = await getPost(postId);
    if (!post) {
      log.error('Post not found');
      return;
    }

    const client = await getClientById(post.client_id);
    if (!client) {
      log.error('Client not found');
      return;
    }

    const config = loadConfig();
    const ownerNumber = config.ownerWhatsapp;

    const photoUrl = post.edited_photo_url || post.original_photo_url;
    if (photoUrl) {
      await sendImage(ownerNumber, photoUrl, `📸 ${client.name}`);
    }

    const captionPreviews: string[] = [];
    for (const [platform, caption] of Object.entries(post.captions)) {
      const platformLabel = platform.charAt(0).toUpperCase() + platform.slice(1);
      const hashtagList = post.hashtags[platform];
      let preview = `*${platformLabel}:*\n${caption}`;
      if (hashtagList && hashtagList.length > 0) {
        preview += `\n\n${hashtagList.join(' ')}`;
      }
      captionPreviews.push(preview);
    }

    const previewBody = [
      `🏢 *${client.name}*`,
      `📋 Post #${truncate(postId, 8)}`,
      `📱 Platforms: ${post.platforms.join(', ')}`,
      '',
      ...captionPreviews,
    ].join('\n');

    const messageId = await sendButtons(
      ownerNumber,
      truncate(previewBody, 1024),
      [
        { id: `approve_${postId}`, title: '✅ Approve' },
        { id: `redo_${postId}`, title: '🔄 Redo' },
        { id: `skip_${postId}`, title: '⏭️ Skip' },
      ]
    );

    await updatePostStatus(postId, 'preview', {
      approval_message_id: messageId,
    });

    log.info({ messageId, ownerNumber }, 'Preview sent to owner');
  } catch (error) {
    log.error({ err: error }, 'Preview agent failed');
    await updatePostStatus(postId, 'failed', {
      error: error instanceof Error ? error.message : 'Preview failed',
    }).catch(() => {});
  }
}

/**
 * Handle approval response from owner via WhatsApp
 */
export async function handleApprovalResponse(
  buttonId: string
): Promise<void> {
  const log = logger.child({ agent: 'preview', buttonId });

  const parts = buttonId.split('_');
  const action = parts[0];
  const postId = parts.slice(1).join('_');

  if (!postId) {
    log.warn('No post ID in button response');
    return;
  }

  const post = await getPost(postId);
  if (!post) {
    log.warn({ postId }, 'Post not found for approval response');
    return;
  }

  switch (action) {
    case 'approve': {
      log.info({ postId }, 'Post approved');
      await updatePostStatus(postId, 'approved');

      const { runPublisher } = await import('./publisher.js');
      runPublisher({ postId }).catch((err) => {
        log.error({ err, postId }, 'Publisher agent failed');
      });
      break;
    }

    case 'redo': {
      log.info({ postId }, 'Redo requested, re-running caption agent');
      await updatePostStatus(postId, 'captioning');

      const { runCaption } = await import('./caption.js');
      runCaption({ postId }).catch((err) => {
        log.error({ err, postId }, 'Caption agent failed on redo');
      });
      break;
    }

    case 'skip': {
      log.info({ postId }, 'Post skipped by owner');
      await updatePostStatus(postId, 'failed', {
        error: 'Skipped by owner',
      });
      break;
    }

    default:
      log.warn({ action }, 'Unknown approval action');
  }
}
