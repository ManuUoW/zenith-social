import type { Request, Response } from 'express';
import { loadConfig } from '../../config.js';
import logger from '../../utils/logger.js';
import { normalizePhone } from '../../utils/helpers.js';
import { runIntake } from '../../agents/intake.js';
import { handleApprovalResponse } from '../../agents/preview.js';
import { getClientByPhone } from '../../services/supabase.js';
import { sendText } from '../../services/whatsapp.js';
import type { WhatsAppWebhookBody, WhatsAppMessage } from '../../types.js';

/**
 * GET /webhook/whatsapp — verification
 */
export function verifyWebhook(req: Request, res: Response): void {
  const config = loadConfig();
  const mode = req.query['hub.mode'] as string;
  const token = req.query['hub.verify_token'] as string;
  const challenge = req.query['hub.challenge'] as string;

  if (mode === 'subscribe' && token === config.whatsapp.verifyToken) {
    logger.info('WhatsApp webhook verified');
    res.status(200).send(challenge);
  } else {
    logger.warn({ mode, token }, 'WhatsApp webhook verification failed');
    res.sendStatus(403);
  }
}

/**
 * POST /webhook/whatsapp — receive messages
 */
export async function handleWebhook(req: Request, res: Response): Promise<void> {
  res.sendStatus(200);

  try {
    const body = req.body as WhatsAppWebhookBody;

    if (body.object !== 'whatsapp_business_account') return;

    for (const entry of body.entry) {
      for (const change of entry.changes) {
        if (change.field !== 'messages') continue;

        const messages = change.value.messages;
        if (!messages || messages.length === 0) continue;

        for (const message of messages) {
          processMessage(message).catch((err) => {
            logger.error({ err }, 'Error processing message');
          });
        }
      }
    }
  } catch (error) {
    logger.error({ err: error }, 'Error processing webhook');
  }
}

async function processMessage(message: WhatsAppMessage): Promise<void> {
  const config = loadConfig();
  const fromNumber = normalizePhone(message.from);
  const isOwner = fromNumber === config.ownerWhatsapp;

  const log = logger.child({
    handler: 'webhook',
    from: fromNumber,
    type: message.type,
    messageId: message.id,
    isOwner,
  });

  log.info('Processing incoming message');

  switch (message.type) {
    case 'image': {
      if (!message.image) break;
      log.info('Image received, triggering intake');
      runIntake({
        fromNumber,
        mediaId: message.image.id,
        caption: message.image.caption,
      }).catch((err) => {
        log.error({ err }, 'Intake failed for image');
      });
      break;
    }

    case 'interactive': {
      const buttonReply = message.interactive?.button_reply;
      if (!buttonReply) break;

      if (isOwner) {
        log.info({ buttonId: buttonReply.id }, 'Owner button response');
        handleApprovalResponse(buttonReply.id).catch((err) => {
          log.error({ err }, 'Approval handling failed');
        });
      } else {
        log.warn('Non-owner sent interactive response, ignoring');
      }
      break;
    }

    case 'button': {
      const payload = message.button?.payload;
      if (!payload) break;

      if (isOwner) {
        log.info({ payload }, 'Owner button response (quick reply)');
        handleApprovalResponse(payload).catch((err) => {
          log.error({ err }, 'Approval handling failed');
        });
      }
      break;
    }

    case 'text': {
      if (!message.text) break;
      const text = message.text.body;

      if (isOwner) {
        log.info({ text }, 'Text from owner (logged for reference)');
        break;
      }

      const client = await getClientByPhone(fromNumber);
      if (client) {
        log.info({ clientName: client.name, text }, 'Text from client');
        await sendText(
          fromNumber,
          `Got your message! 📝 Send a photo when you're ready for us to create a post.`
        );
      } else {
        log.info('Text from unknown number');
        await sendText(
          fromNumber,
          "Hi! This number isn't registered with ZENITH. Contact us to get started."
        );
      }
      break;
    }

    default:
      log.info('Unhandled message type');
  }
}
