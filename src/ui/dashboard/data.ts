import { getSupabase } from '../../db.js';
import type { Client, Post, Analytics } from '../../types.js';

export interface DashboardData {
  clients: Client[];
  queue: Post[];
  publishedToday: number;
  analytics: {
    likes: number;
    comments: number;
    shares: number;
    reach: number;
  };
}

function loadEnv(): void {
  try {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx);
        const value = trimmed.slice(eqIdx + 1);
        if (!process.env[key]) process.env[key] = value;
      }
    }
  } catch {
    // ignore
  }
}

export async function fetchDashboardData(): Promise<DashboardData> {
  loadEnv();

  try {
    const db = getSupabase();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [clientsResult, queueResult, publishedResult, analyticsResult] = await Promise.all([
      db.from('clients').select('*').order('name'),
      db.from('posts').select('*').not('status', 'in', '("published","failed")').order('created_at', { ascending: false }).limit(20),
      db.from('posts').select('id').eq('status', 'published').gte('published_at', today.toISOString()),
      db.from('analytics').select('likes,comments,shares,reach').gte('collected_at', today.toISOString()),
    ]);

    const analytics = (analyticsResult.data || []) as Array<{ likes: number; comments: number; shares: number; reach: number }>;
    const totals = analytics.reduce(
      (acc, a) => ({
        likes: acc.likes + (a.likes || 0),
        comments: acc.comments + (a.comments || 0),
        shares: acc.shares + (a.shares || 0),
        reach: acc.reach + (a.reach || 0),
      }),
      { likes: 0, comments: 0, shares: 0, reach: 0 }
    );

    return {
      clients: (clientsResult.data || []) as Client[],
      queue: (queueResult.data || []) as Post[],
      publishedToday: (publishedResult.data || []).length,
      analytics: totals,
    };
  } catch {
    return {
      clients: [],
      queue: [],
      publishedToday: 0,
      analytics: { likes: 0, comments: 0, shares: 0, reach: 0 },
    };
  }
}
