import logger from '../utils/logger.js';
import { getClientByPhone } from '../services/supabase.js';
import { downloadMedia, sendText } from '../services/whatsapp.js';
import { uploadToStorage, createPost } from '../services/supabase.js';
import { runEditor } from './editor.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Agent 1: Intake
 *
 * Triggered when a client sends a photo via WhatsApp.
 */
export async function runIntake(params: {
  fromNumber: string;
  mediaId: string;
  caption?: string;
}): Promise<void> {
  const { fromNumber, mediaId } = params;
  const log = logger.child({ agent: 'intake', fromNumber, mediaId });

  try {
    const client = await getClientByPhone(fromNumber);

    if (!client) {
      log.info('Unknown number, sending registration message');
      await sendText(
        fromNumber,
        "Hi! This number isn't registered with ZENITH. Contact us to get started."
      );
      return;
    }

    log.info({ clientId: client.id, clientName: client.name }, 'Client identified');

    log.info('Downloading photo from WhatsApp');
    const photoBuffer = await downloadMedia(mediaId);

    const fileName = `${uuidv4()}.jpg`;
    const storagePath = `${client.id}/${fileName}`;

    log.info({ storagePath }, 'Uploading photo to Supabase Storage');
    const photoUrl = await uploadToStorage(
      'client-photos',
      storagePath,
      photoBuffer,
      'image/jpeg'
    );

    const post = await createPost({
      client_id: client.id,
      original_photo_url: photoUrl,
      platforms: client.platforms,
    });

    log.info({ postId: post.id }, 'Post created, triggering editor');

    await sendText(
      fromNumber,
      `📸 Got it, ${client.contact_name}! Processing your photo now...`
    );

    runEditor({ postId: post.id }).catch((err) => {
      log.error({ err, postId: post.id }, 'Editor agent failed');
    });
  } catch (error) {
    log.error({ err: error }, 'Intake agent failed');
    throw error;
  }
}
