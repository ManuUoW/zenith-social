import { C } from '../ui/colors.js';
import { spin } from '../ui/spinner.js';
import { makeTable } from '../ui/table.js';
import { loadEnv } from '../utils/env.js';
import { loadConfig } from '../config.js';

interface ServiceResult {
  name: string;
  status: 'ok' | 'failed' | 'skipped';
  latency: string;
  details: string;
}

export async function runDoctor(): Promise<void> {
  loadEnv();
  console.log(C.header('\n  ZENITH Health Check\n'));

  const config = loadConfig();
  const results: ServiceResult[] = [];

  const spinner = spin('Checking services...');

  // 1. Supabase
  {
    const start = Date.now();
    try {
      if (!config.supabase.url || !config.supabase.serviceKey) {
        results.push({ name: 'Supabase', status: 'failed', latency: '—', details: 'Not configured' });
      } else {
        const { getSupabase } = await import('../db.js');
        const db = getSupabase();
        const { error } = await db.from('clients').select('id').limit(1);
        const ms = Date.now() - start;
        if (error) {
          results.push({ name: 'Supabase', status: 'failed', latency: `${ms}ms`, details: error.message });
        } else {
          results.push({ name: 'Supabase', status: 'ok', latency: `${ms}ms`, details: 'Connected' });
        }
      }
    } catch (err) {
      results.push({ name: 'Supabase', status: 'failed', latency: '—', details: String(err).slice(0, 50) });
    }
  }

  // 2. Gemini
  {
    const start = Date.now();
    try {
      if (!config.gemini.apiKey) {
        results.push({ name: 'Gemini', status: 'failed', latency: '—', details: 'API key not set' });
      } else {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${config.gemini.apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Say OK' }] }],
            generationConfig: { maxOutputTokens: 10 },
          }),
        });
        const ms = Date.now() - start;
        if (!res.ok) {
          const text = await res.text();
          results.push({ name: 'Gemini', status: 'failed', latency: `${ms}ms`, details: text.slice(0, 50) });
        } else {
          results.push({ name: 'Gemini', status: 'ok', latency: `${ms}ms`, details: 'API responding' });
        }
      }
    } catch (err) {
      results.push({ name: 'Gemini', status: 'failed', latency: '—', details: String(err).slice(0, 50) });
    }
  }

  // 3. Late.dev
  {
    const start = Date.now();
    try {
      if (!config.late.apiKey) {
        results.push({ name: 'Late.dev', status: 'failed', latency: '—', details: 'API key not set' });
      } else {
        const res = await fetch('https://getlate.dev/api/v1/profiles', {
          headers: { Authorization: `Bearer ${config.late.apiKey}` },
        });
        const ms = Date.now() - start;
        if (res.ok || res.status === 200) {
          results.push({ name: 'Late.dev', status: 'ok', latency: `${ms}ms`, details: 'API responding' });
        } else {
          results.push({ name: 'Late.dev', status: 'failed', latency: `${ms}ms`, details: `HTTP ${res.status}` });
        }
      }
    } catch (err) {
      results.push({ name: 'Late.dev', status: 'failed', latency: '—', details: String(err).slice(0, 50) });
    }
  }

  // 4. WhatsApp
  {
    const start = Date.now();
    try {
      if (!config.whatsapp.accessToken) {
        results.push({ name: 'WhatsApp', status: 'failed', latency: '—', details: 'Token not set' });
      } else {
        const res = await fetch('https://graph.facebook.com/v21.0/me', {
          headers: { Authorization: `Bearer ${config.whatsapp.accessToken}` },
        });
        const ms = Date.now() - start;
        if (res.ok) {
          results.push({ name: 'WhatsApp', status: 'ok', latency: `${ms}ms`, details: 'Token valid' });
        } else {
          results.push({ name: 'WhatsApp', status: 'failed', latency: `${ms}ms`, details: `HTTP ${res.status}` });
        }
      }
    } catch (err) {
      results.push({ name: 'WhatsApp', status: 'failed', latency: '—', details: String(err).slice(0, 50) });
    }
  }

  // 5. Picsart (optional)
  {
    if (!config.picsart.apiKey) {
      results.push({ name: 'Picsart', status: 'skipped', latency: '—', details: 'Optional — not configured' });
    } else {
      const start = Date.now();
      try {
        const res = await fetch('https://api.picsart.io/tools/1.0/enhance', {
          method: 'OPTIONS',
          headers: { 'X-Picsart-API-Key': config.picsart.apiKey },
        });
        const ms = Date.now() - start;
        results.push({ name: 'Picsart', status: 'ok', latency: `${ms}ms`, details: 'API reachable' });
      } catch (err) {
        results.push({ name: 'Picsart', status: 'failed', latency: '—', details: String(err).slice(0, 50) });
      }
    }
  }

  // 6. PM2
  {
    try {
      const { pm2Status } = await import('../utils/pm2.js');
      const pm2 = await pm2Status('zenith-server');
      if (pm2.status === 'online') {
        results.push({ name: 'PM2 Server', status: 'ok', latency: '—', details: 'zenith-server online' });
      } else if (pm2.status === 'not found') {
        results.push({ name: 'PM2 Server', status: 'skipped', latency: '—', details: 'Not running (run zenith pipeline start)' });
      } else {
        results.push({ name: 'PM2 Server', status: 'failed', latency: '—', details: `Status: ${pm2.status}` });
      }
    } catch {
      results.push({ name: 'PM2 Server', status: 'skipped', latency: '—', details: 'PM2 not installed' });
    }
  }

  spinner.stop();

  const table = makeTable(['Service', 'Status', 'Latency', 'Details'], [14, 10, 10, 40]);

  for (const result of results) {
    const statusStr =
      result.status === 'ok' ? C.success('✓ OK')
      : result.status === 'failed' ? C.error('✗ Failed')
      : C.warning('– Skipped');

    table.push([result.name, statusStr, C.dim(result.latency), C.dim(result.details)]);
  }

  console.log(table.toString());

  const failed = results.filter((r) => r.status === 'failed');
  if (failed.length > 0) {
    console.log('\n' + C.warning(`  ${failed.length} service(s) failed. Run `) + C.primary('zenith init') + C.warning(' to reconfigure.'));
  } else {
    console.log('\n' + C.success('  All services healthy.'));
  }
  console.log('');
}
