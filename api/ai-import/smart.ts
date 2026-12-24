import type { IncomingMessage, ServerResponse } from 'http';
import {
  handleSmartTextImportRequest,
  type SmartTextImportPayload,
} from '../_lib/photoImportCore.js';

const MAX_RAW_JSON_BODY_BYTES = 512 * 1024; // 512 KB accommodates 200k-char messy text JSON

export interface VercelSmartRequest extends IncomingMessage {
  method?: string;
  body?: unknown;
}

export interface VercelSmartResponse extends ServerResponse {
  status?: (statusCode: number) => VercelSmartResponse;
  json?: (body: unknown) => VercelSmartResponse | void;
}

function sendJson(res: VercelSmartResponse, statusCode: number, body: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const chained = res.status(statusCode);
    if (typeof chained.json === 'function') {
      chained.json(body);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function readHeaderValue(headers: IncomingMessage['headers'], name: string): string {
  const raw = headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return typeof raw === 'string' ? raw : '';
}

function resolveClientIp(req: VercelSmartRequest): string {
  const vercelForwarded = readHeaderValue(req.headers, 'x-vercel-forwarded-for');
  if (vercelForwarded) {
    const first = vercelForwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const forwarded = readHeaderValue(req.headers, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = readHeaderValue(req.headers, 'x-real-ip').trim();
  if (realIp) return realIp;
  return req.socket?.remoteAddress || 'unknown';
}

async function readRawJsonBody(
  req: VercelSmartRequest
): Promise<
  | { ok: true; payload: SmartTextImportPayload }
  | { ok: false; status: number; code: 'invalid_request' | 'input_too_large' }
> {
  if (req.body !== undefined) {
    if (typeof req.body === 'object' && req.body !== null && !Buffer.isBuffer(req.body)) {
      return { ok: true, payload: req.body as SmartTextImportPayload };
    }
    const rawStr = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : '';
    if (Buffer.byteLength(rawStr, 'utf8') > MAX_RAW_JSON_BODY_BYTES) {
      return { ok: false, status: 413, code: 'input_too_large' };
    }
    try {
      const parsed = JSON.parse(rawStr) as SmartTextImportPayload;
      return { ok: true, payload: parsed };
    } catch {
      return { ok: false, status: 400, code: 'invalid_request' };
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (
      outcome:
        | { ok: true; payload: SmartTextImportPayload }
        | { ok: false; status: number; code: 'invalid_request' | 'input_too_large' }
    ) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
      totalBytes += buf.length;
      if (totalBytes > MAX_RAW_JSON_BODY_BYTES) {
        finish({ ok: false, status: 413, code: 'input_too_large' });
        req.resume();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      const rawText = Buffer.concat(chunks).toString('utf8');
      if (!rawText.trim()) {
        finish({ ok: false, status: 400, code: 'invalid_request' });
        return;
      }
      try {
        const parsed = JSON.parse(rawText) as SmartTextImportPayload;
        finish({ ok: true, payload: parsed });
      } catch {
        finish({ ok: false, status: 400, code: 'invalid_request' });
      }
    });

    req.on('error', () => {
      finish({ ok: false, status: 400, code: 'invalid_request' });
    });
  });
}

export default async function handler(
  req: VercelSmartRequest,
  res: VercelSmartResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { ok: false, code: 'method_not_allowed' });
    return;
  }

  const contentType = readHeaderValue(req.headers, 'content-type').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendJson(res, 400, { ok: false, code: 'invalid_content_type' });
    return;
  }

  const bodyResult = await readRawJsonBody(req);
  if (!bodyResult.ok) {
    sendJson(res, bodyResult.status, { ok: false, code: bodyResult.code });
    return;
  }

  const clientIp = resolveClientIp(req);
  const result = await handleSmartTextImportRequest(bodyResult.payload, {
    clientIp,
  });

  sendJson(res, result.status, result.body);
}
