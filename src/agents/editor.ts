import logger from '../utils/logger.js';
import { getPost, updatePostStatus, downloadFromStorage, uploadToStorage } from '../services/supabase.js';
import { enhancePhoto } from '../services/picsart.js';
import { runCaption } from './caption.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Agent 2: Editor
 *
 * Downloads the original photo, enhances it via Picsart (if configured),
 * uploads the result, and triggers the caption agent.
 */
export async function runEditor(params: { postId: string }): Promise<void> {
  const { postId } = params;
  const log = logger.child({ agent: 'editor', postId });

  try {
    const post = await getPost(postId);
    if (!post) {
      log.error('Post not found');
      return;
    }

    if (!post.original_photo_url) {
      log.error('Post has no original photo URL');
      await updatePostStatus(postId, 'failed', { error: 'No original photo' });
      return;
    }

    await updatePostStatus(postId, 'editing');

    const urlParts = post.original_photo_url.split('/client-photos/');
    const storagePath = urlParts.length > 1 ? urlParts[1] : null;

    let photoBuffer: Buffer;

    if (storagePath) {
      log.info({ storagePath }, 'Downloading original from storage');
      photoBuffer = await downloadFromStorage('client-photos', storagePath);
    } else {
      log.info('Downloading original from URL');
      const res = await fetch(post.original_photo_url);
      if (!res.ok) throw new Error(`Failed to download original photo (${res.status})`);
      const arrayBuffer = await res.arrayBuffer();
      photoBuffer = Buffer.from(arrayBuffer);
    }

    log.info('Enhancing photo');
    const enhancedBuffer = await enhancePhoto(photoBuffer);

    const fileName = `edited-${uuidv4()}.jpg`;
    const editedPath = `${post.client_id}/${fileName}`;

    const editedUrl = await uploadToStorage(
      'client-photos',
      editedPath,
      enhancedBuffer,
      'image/jpeg'
    );

    await updatePostStatus(postId, 'captioning', {
      edited_photo_url: editedUrl,
    });

    log.info({ editedUrl }, 'Photo edited, triggering caption agent');

    runCaption({ postId }).catch((err) => {
      log.error({ err, postId }, 'Caption agent failed');
    });
  } catch (error) {
    log.error({ err: error }, 'Editor agent failed');
    await updatePostStatus(postId, 'failed', {
      error: error instanceof Error ? error.message : 'Editor failed',
    }).catch(() => {});
  }
}
