import { loadConfig } from '../config.js';
import { withRetry } from '../utils/retry.js';
import logger from '../utils/logger.js';
import type { LateAccount, LatePostResult } from '../types.js';

const LATE_BASE = 'https://getlate.dev/api/v1';

function getHeaders(): Record<string, string> {
  const config = loadConfig();
  return {
    'Authorization': `Bearer ${config.late.apiKey}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Create a new profile (represents a client) on Late.dev
 */
export async function createProfile(name: string): Promise<string> {
  return withRetry(async () => {
    const res = await fetch(`${LATE_BASE}/profiles`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ name }),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Late createProfile failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, string>;
    const profileId: string = data['id'] as string;
    logger.info({ profileId, name }, 'Late.dev profile created');
    return profileId;
  }, { label: 'late-createProfile' });
}

/**
 * Get OAuth URL to connect a social media account
 */
export async function connectAccount(
  profileId: string,
  platform: string
): Promise<string> {
  return withRetry(async () => {
    const res = await fetch(`${LATE_BASE}/profiles/${profileId}/connect`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ platform }),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Late connectAccount failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, string>;
    const oauthUrl: string = data['url'] as string;
    logger.info({ profileId, platform }, 'Late.dev connect URL generated');
    return oauthUrl;
  }, { label: 'late-connectAccount' });
}

/**
 * Get all connected accounts for a profile
 */
export async function getAccounts(profileId: string): Promise<LateAccount[]> {
  return withRetry(async () => {
    const res = await fetch(`${LATE_BASE}/profiles/${profileId}/accounts`, {
      headers: getHeaders(),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Late getAccounts failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const rawAccounts = (data['accounts'] || data || []) as Array<Record<string, unknown>>;
    const accounts: LateAccount[] = rawAccounts.map((a) => ({
      id: a['id'] as string,
      platform: a['platform'] as string,
      name: (a['name'] as string) || '',
      profile_id: profileId,
    }));

    logger.info({ profileId, count: accounts.length }, 'Late.dev accounts fetched');
    return accounts;
  }, { label: 'late-getAccounts' });
}

/**
 * List all profiles on Late.dev
 */
export async function listProfiles(): Promise<Array<Record<string, unknown>>> {
  return withRetry(async () => {
    const res = await fetch(`${LATE_BASE}/profiles`, {
      headers: getHeaders(),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Late listProfiles failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as unknown;
    return (Array.isArray(data) ? data : []) as Array<Record<string, unknown>>;
  }, { label: 'late-listProfiles' });
}

/**
 * Upload media to Late.dev
 */
export async function uploadMedia(
  photoBuffer: Buffer,
  filename: string = 'photo.jpg'
): Promise<string> {
  return withRetry(async () => {
    const config = loadConfig();
    const formData = new FormData();
    const blob = new Blob([photoBuffer], { type: 'image/jpeg' });
    formData.append('file', blob, filename);

    const res = await fetch(`${LATE_BASE}/media`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.late.apiKey}`,
      },
      body: formData,
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Late uploadMedia failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, string>;
    const mediaUrl: string = (data['url'] || data['media_url']) as string;
    logger.info({ mediaUrl }, 'Media uploaded to Late.dev');
    return mediaUrl;
  }, { label: 'late-uploadMedia' });
}

/**
 * Schedule or immediately publish a post via Late.dev
 */
export async function schedulePost(params: {
  platforms: Array<{ platform: string; accountId: string }>;
  text: string;
  mediaUrl?: string;
  scheduledFor?: string;
  publishNow?: boolean;
}): Promise<LatePostResult> {
  return withRetry(async () => {
    const payload: Record<string, unknown> = {
      platforms: params.platforms.map((p) => ({
        platform: p.platform,
        account_id: p.accountId,
      })),
      text: params.text,
    };

    if (params.mediaUrl) {
      payload['media'] = [{ url: params.mediaUrl }];
    }

    if (params.scheduledFor) {
      payload['scheduled_for'] = params.scheduledFor;
    }

    if (params.publishNow) {
      payload['publish_now'] = true;
    }

    const res = await fetch(`${LATE_BASE}/posts`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Late schedulePost failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const result: LatePostResult = {
      id: data['id'] as string,
      status: (data['status'] as string) || 'scheduled',
      platforms: (data['platforms'] || []) as LatePostResult['platforms'],
    };

    logger.info({ postId: result.id, status: result.status }, 'Post scheduled via Late.dev');
    return result;
  }, { label: 'late-schedulePost' });
}
