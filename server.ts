import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OFFICIAL_SMS_SENDER_PHONE = (process.env.SMS_SENDER_ID || '01309116057').trim() || '01309116057';
const PORT = Number(process.env.PORT) || 3000;

interface SmsRecipientInput {
  recipientName?: string;
  phone: string;
  message: string;
}

interface SmsDispatchResult {
  phone: string;
  delivered: boolean;
  status: 'SENT' | 'DRAFT';
  senderPhone: string;
  error?: string;
}

function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('8801') && digits.length === 13) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

async function sendViaGateway(
  gatewayUrl: string,
  apiKey: string,
  senderPhone: string,
  recipient: SmsRecipientInput
): Promise<SmsDispatchResult> {
  const normalizedPhone = normalizeBdPhone(recipient.phone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return {
      phone: recipient.phone,
      delivered: false,
      status: 'DRAFT',
      senderPhone,
      error: 'অবৈধ মোবাইল নম্বর',
    };
  }

  try {
    const contentType = (process.env.SMS_GATEWAY_FORMAT || 'json').toLowerCase();
    const payload = {
      api_key: apiKey,
      senderid: senderPhone,
      from: senderPhone,
      number: normalizedPhone,
      to: normalizedPhone,
      message: recipient.message,
    };

    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers:
        contentType === 'form'
          ? { 'Content-Type': 'application/x-www-form-urlencoded' }
          : { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body:
        contentType === 'form'
          ? new URLSearchParams(payload).toString()
          : JSON.stringify(payload),
    });

    if (!res.ok) {
      return {
        phone: recipient.phone,
        delivered: false,
        status: 'DRAFT',
        senderPhone,
        error: `Gateway HTTP ${res.status}`,
      };
    }

    return {
      phone: recipient.phone,
      delivered: true,
      status: 'SENT',
      senderPhone,
    };
  } catch (err) {
    return {
      phone: recipient.phone,
      delivered: false,
      status: 'DRAFT',
      senderPhone,
      error: err instanceof Error ? err.message : 'SMS gateway request failed',
    };
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/sms/status', (_req: Request, res: Response) => {
    const gatewayUrl = (process.env.SMS_GATEWAY_URL || '').trim();
    const apiKey = (process.env.SMS_GATEWAY_API_KEY || '').trim();
    res.json({
      configured: Boolean(gatewayUrl && apiKey),
      senderPhone: OFFICIAL_SMS_SENDER_PHONE,
    });
  });

  app.post('/api/sms/send', async (req: Request, res: Response) => {
    const body = req.body as { recipients?: SmsRecipientInput[] } | undefined;
    const recipients = Array.isArray(body?.recipients) ? body.recipients.slice(0, 200) : [];

    if (recipients.length === 0) {
      res.status(400).json({
        configured: false,
        senderPhone: OFFICIAL_SMS_SENDER_PHONE,
        results: [],
        error: 'প্রাপকের তালিকা খালি।',
      });
      return;
    }

    const gatewayUrl = (process.env.SMS_GATEWAY_URL || '').trim();
    const apiKey = (process.env.SMS_GATEWAY_API_KEY || '').trim();

    if (!gatewayUrl || !apiKey) {
      res.json({
        configured: false,
        senderPhone: OFFICIAL_SMS_SENDER_PHONE,
        results: recipients.map((r) => ({
          phone: r.phone,
          delivered: false,
          status: 'DRAFT' as const,
          senderPhone: OFFICIAL_SMS_SENDER_PHONE,
          error: 'SMS_GATEWAY_NOT_CONFIGURED',
        })),
      });
      return;
    }

    const results = await Promise.all(
      recipients.map((r) => sendViaGateway(gatewayUrl, apiKey, OFFICIAL_SMS_SENDER_PHONE, r))
    );

    res.json({
      configured: true,
      senderPhone: OFFICIAL_SMS_SENDER_PHONE,
      results,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
