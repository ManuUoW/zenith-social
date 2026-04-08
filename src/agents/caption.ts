import logger from '../utils/logger.js';
import { getPost, updatePostStatus, getBrandVoice, getClientById } from '../services/supabase.js';
import { generateCaptions } from '../services/gemini.js';
import { runPreview } from './preview.js';
import type { BrandVoice } from '../types.js';

/**
 * Agent 3: Caption
 */
export async function runCaption(params: { postId: string }): Promise<void> {
  const { postId } = params;
  const log = logger.child({ agent: 'caption', postId });

  try {
    const post = await getPost(postId);
    if (!post) {
      log.error('Post not found');
      return;
    }

    await updatePostStatus(postId, 'captioning');

    const brandVoice = await getBrandVoice(post.client_id);
    const defaultBrandVoice: BrandVoice = {
      id: '',
      client_id: post.client_id,
      tone: 'professional',
      industry: '',
      audience: 'general audience',
      language: 'en',
      hashtag_sets: [],
      example_posts: [],
      keywords: [],
      custom_instructions: '',
      created_at: '',
    };

    const voice = brandVoice || defaultBrandVoice;

    const photoUrl = post.edited_photo_url || post.original_photo_url;
    if (!photoUrl) {
      log.error('No photo URL available');
      await updatePostStatus(postId, 'failed', { error: 'No photo URL for captioning' });
      return;
    }

    log.info({ photoUrl }, 'Downloading photo for Gemini vision');
    const photoRes = await fetch(photoUrl);
    if (!photoRes.ok) {
      throw new Error(`Failed to download photo for captioning (${photoRes.status})`);
    }

    const photoArrayBuffer = await photoRes.arrayBuffer();
    const photoBase64 = Buffer.from(photoArrayBuffer).toString('base64');
    const contentType = photoRes.headers.get('content-type') || 'image/jpeg';

    log.info({ platforms: post.platforms }, 'Generating captions via Gemini');
    const captionSet = await generateCaptions({
      photoBase64,
      mimeType: contentType,
      brandVoice: voice,
      platforms: post.platforms,
    });

    const captions: Record<string, string> = {};
    const hashtags: Record<string, string[]> = {};

    for (const platform of post.platforms) {
      const key = platform as keyof typeof captionSet;
      const result = captionSet[key];
      if (result) {
        captions[platform] = result.caption;
        if (result.hashtags) {
          hashtags[platform] = result.hashtags;
        }
      }
    }

    await updatePostStatus(postId, 'preview', {
      captions,
      hashtags,
    });

    const client = await getClientById(post.client_id);
    log.info(
      { clientName: client?.name, captionCount: Object.keys(captions).length },
      'Captions generated, triggering preview'
    );

    runPreview({ postId }).catch((err) => {
      log.error({ err, postId }, 'Preview agent failed');
    });
  } catch (error) {
    log.error({ err: error }, 'Caption agent failed');

    try {
      const post = await getPost(postId);
      if (post) {
        const client = await getClientById(post.client_id);
        const fallbackCaption = `New post from ${client?.name || 'our client'}! 📸`;
        const captions: Record<string, string> = {};
        for (const platform of post.platforms) {
          captions[platform] = fallbackCaption;
        }

        await updatePostStatus(postId, 'preview', { captions, hashtags: {} });
        log.warn('Used fallback captions due to Gemini failure');

        runPreview({ postId }).catch((err) => {
          log.error({ err, postId }, 'Preview agent failed after fallback');
        });
      }
    } catch (fallbackError) {
      log.error({ err: fallbackError }, 'Fallback caption also failed');
      await updatePostStatus(postId, 'failed', {
        error: error instanceof Error ? error.message : 'Caption generation failed',
      }).catch(() => {});
    }
  }
}
