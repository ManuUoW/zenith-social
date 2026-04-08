import express from 'express';
import type { Request, Response } from 'express';
import { handleWebhook, verifyWebhook } from './webhooks/whatsapp.js';
import logger from '../utils/logger.js';
import { loadEnv } from '../utils/env.js';

export function createApp(): express.Application {
  loadEnv();
  const app = express();
  app.use(express.json());

  // Health check
  app.get('/health', (_: Request, res: Response) => {
    res.json({ status: 'ok', service: 'zenith-social', time: new Date().toISOString() });
  });

  // WhatsApp webhooks
  app.get('/webhook/whatsapp', verifyWebhook);
  app.post('/webhook/whatsapp', (req: Request, res: Response) => {
    void handleWebhook(req, res);
  });

  // Internal API
  app.post('/api/posts/:id/approve', async (req: Request, res: Response) => {
    try {
      const postId = req.params['id'] as string;
      const { updatePostStatus } = await import('../services/supabase.js');
      const { runPublisher } = await import('../agents/publisher.js');
      await updatePostStatus(postId, 'approved');
      void runPublisher({ postId });
      res.json({ status: 'ok' });
    } catch (err) {
      logger.error({ err }, 'Failed to approve post via API');
      res.status(500).json({ error: String(err) });
    }
  });

  app.post('/api/posts/:id/redo', async (req: Request, res: Response) => {
    try {
      const postId = req.params['id'] as string;
      const { updatePostStatus } = await import('../services/supabase.js');
      const { runCaption } = await import('../agents/caption.js');
      await updatePostStatus(postId, 'captioning', { captions: {}, hashtags: {} });
      void runCaption({ postId });
      res.json({ status: 'ok' });
    } catch (err) {
      logger.error({ err }, 'Failed to redo post via API');
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/clients', async (_: Request, res: Response) => {
    try {
      const { getAllClients } = await import('../services/supabase.js');
      const clients = await getAllClients();
      res.json(clients);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/queue', async (_: Request, res: Response) => {
    try {
      const { getAllPosts } = await import('../services/supabase.js');
      const posts = await getAllPosts();
      const queued = posts.filter((p) =>
        ['intake', 'editing', 'captioning', 'preview', 'approved', 'scheduled'].includes(p.status)
      );
      res.json(queued);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  return app;
}
