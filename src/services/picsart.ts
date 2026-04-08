import { loadConfig } from '../config.js';
import { withRetry } from '../utils/retry.js';
import logger from '../utils/logger.js';

const PICSART_BASE = 'https://api.picsart.io/tools/1.0';

/**
 * Check if Picsart is configured
 */
export function isPicsartConfigured(): boolean {
  const config = loadConfig();
  return !!config.picsart.apiKey;
}

/**
 * Auto-enhance a photo using Picsart API
 */
export async function enhancePhoto(photoBuffer: Buffer): Promise<Buffer> {
  const config = loadConfig();

  if (!config.picsart.apiKey) {
    logger.info('Picsart not configured, skipping photo enhancement');
    return photoBuffer;
  }

  return withRetry(async () => {
    const formData = new FormData();
    const blob = new Blob([photoBuffer], { type: 'image/jpeg' });
    formData.append('image', blob, 'photo.jpg');

    const res = await fetch(`${PICSART_BASE}/enhance`, {
      method: 'POST',
      headers: {
        'X-Picsart-API-Key': config.picsart.apiKey,
        'Accept': 'application/json',
      },
      body: formData,
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Picsart enhance failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, Record<string, string>>;
    const enhancedUrl: string = data['data']?.['url'] as string;

    if (!enhancedUrl) {
      throw new Error('Picsart returned no enhanced URL');
    }

    const imageRes = await fetch(enhancedUrl);
    if (!imageRes.ok) {
      throw new Error(`Failed to download enhanced image (${imageRes.status})`);
    }

    const arrayBuffer = await imageRes.arrayBuffer();
    const result = Buffer.from(arrayBuffer);
    logger.info({ originalSize: photoBuffer.length, enhancedSize: result.length }, 'Photo enhanced via Picsart');
    return result;
  }, { label: 'picsart-enhance', maxAttempts: 2 });
}

/**
 * Remove background from a photo using Picsart API
 */
export async function removeBackground(photoBuffer: Buffer): Promise<Buffer> {
  const config = loadConfig();

  if (!config.picsart.apiKey) {
    logger.info('Picsart not configured, skipping background removal');
    return photoBuffer;
  }

  return withRetry(async () => {
    const formData = new FormData();
    const blob = new Blob([photoBuffer], { type: 'image/jpeg' });
    formData.append('image', blob, 'photo.jpg');
    formData.append('output_type', 'cutout');

    const res = await fetch(`${PICSART_BASE}/removebg`, {
      method: 'POST',
      headers: {
        'X-Picsart-API-Key': config.picsart.apiKey,
        'Accept': 'application/json',
      },
      body: formData,
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Picsart removebg failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, Record<string, string>>;
    const resultUrl: string = data['data']?.['url'] as string;

    if (!resultUrl) {
      throw new Error('Picsart returned no result URL');
    }

    const imageRes = await fetch(resultUrl);
    if (!imageRes.ok) {
      throw new Error(`Failed to download processed image (${imageRes.status})`);
    }

    const arrayBuffer = await imageRes.arrayBuffer();
    logger.info('Background removed via Picsart');
    return Buffer.from(arrayBuffer);
  }, { label: 'picsart-removebg', maxAttempts: 2 });
}
