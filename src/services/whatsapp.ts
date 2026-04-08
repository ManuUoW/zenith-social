import { loadConfig } from '../config.js';
import { withRetry } from '../utils/retry.js';
import logger from '../utils/logger.js';

const BASE_URL = 'https://graph.facebook.com/v21.0';

function getHeaders(): Record<string, string> {
  const config = loadConfig();
  return {
    'Authorization': `Bearer ${config.whatsapp.accessToken}`,
    'Content-Type': 'application/json',
  };
}

function getMessagesUrl(): string {
  const config = loadConfig();
  return `${BASE_URL}/${config.whatsapp.phoneNumberId}/messages`;
}

/**
 * Send a text message via WhatsApp
 */
export async function sendText(to: string, body: string): Promise<string> {
  return withRetry(async () => {
    const res = await fetch(getMessagesUrl(), {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body },
      }),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`WhatsApp sendText failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const messages = data['messages'] as Array<Record<string, string>> | undefined;
    const messageId = messages?.[0]?.['id'] || '';
    logger.info({ to, messageId }, 'WhatsApp text sent');
    return messageId;
  }, { label: 'whatsapp-sendText' });
}

/**
 * Send an image message via WhatsApp
 */
export async function sendImage(
  to: string,
  imageUrl: string,
  caption?: string
): Promise<string> {
  return withRetry(async () => {
    const payload: Record<string, unknown> = {
      messaging_product: 'whatsapp',
      to,
      type: 'image',
      image: { link: imageUrl, ...(caption ? { caption } : {}) },
    };

    const res = await fetch(getMessagesUrl(), {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`WhatsApp sendImage failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const messages = data['messages'] as Array<Record<string, string>> | undefined;
    const messageId = messages?.[0]?.['id'] || '';
    logger.info({ to, messageId }, 'WhatsApp image sent');
    return messageId;
  }, { label: 'whatsapp-sendImage' });
}

/**
 * Send interactive button message via WhatsApp
 */
export async function sendButtons(
  to: string,
  body: string,
  buttons: Array<{ id: string; title: string }>,
  headerImageUrl?: string
): Promise<string> {
  return withRetry(async () => {
    const interactive: Record<string, unknown> = {
      type: 'button',
      body: { text: body },
      action: {
        buttons: buttons.map((b) => ({
          type: 'reply',
          reply: { id: b.id, title: b.title },
        })),
      },
    };

    if (headerImageUrl) {
      interactive['header'] = {
        type: 'image',
        image: { link: headerImageUrl },
      };
    }

    const res = await fetch(getMessagesUrl(), {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'interactive',
        interactive,
      }),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`WhatsApp sendButtons failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const messages = data['messages'] as Array<Record<string, string>> | undefined;
    const messageId = messages?.[0]?.['id'] || '';
    logger.info({ to, messageId }, 'WhatsApp buttons sent');
    return messageId;
  }, { label: 'whatsapp-sendButtons' });
}

/**
 * Download media from WhatsApp by media ID
 */
export async function downloadMedia(mediaId: string): Promise<Buffer> {
  return withRetry(async () => {
    const config = loadConfig();

    const metaRes = await fetch(`${BASE_URL}/${mediaId}`, {
      headers: { 'Authorization': `Bearer ${config.whatsapp.accessToken}` },
    });

    if (!metaRes.ok) {
      throw new Error(`Failed to get media URL (${metaRes.status})`);
    }

    const metaData = (await metaRes.json()) as Record<string, string>;
    const mediaUrl: string = metaData['url'] as string;

    const mediaRes = await fetch(mediaUrl, {
      headers: { 'Authorization': `Bearer ${config.whatsapp.accessToken}` },
    });

    if (!mediaRes.ok) {
      throw new Error(`Failed to download media (${mediaRes.status})`);
    }

    const arrayBuffer = await mediaRes.arrayBuffer();
    logger.info({ mediaId, size: arrayBuffer.byteLength }, 'WhatsApp media downloaded');
    return Buffer.from(arrayBuffer);
  }, { label: 'whatsapp-downloadMedia' });
}
