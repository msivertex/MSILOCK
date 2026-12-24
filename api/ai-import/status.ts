import type { IncomingMessage, ServerResponse } from 'http';
import { PHOTO_IMPORT_GEMINI_MODEL } from '../_lib/photoImportShared.js';

export interface VercelStatusRequest extends IncomingMessage {
  method?: string;
}

export interface VercelStatusResponse extends ServerResponse {
  status?: (statusCode: number) => VercelStatusResponse;
  json?: (body: unknown) => VercelStatusResponse | void;
}

function sendJson(res: VercelStatusResponse, statusCode: number, body: unknown): void {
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

export default function handler(req: VercelStatusRequest, res: VercelStatusResponse): void {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { ok: false, code: 'method_not_allowed' });
    return;
  }

  const hasKey = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
  );

  sendJson(res, 200, {
    ok: true,
    photoExtractionAvailable: hasKey,
    smartTextAvailable: hasKey,
    model: PHOTO_IMPORT_GEMINI_MODEL,
  });
}
