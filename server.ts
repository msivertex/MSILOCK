import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handlePhotoImportRequest,
  handleSmartTextImportRequest,
  PHOTO_IMPORT_GEMINI_MODEL,
  type PhotoImportPayload,
  type SmartTextImportPayload,
} from './server/photoImportApi';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Health / capability status endpoint (never exposes API key)
  app.get('/api/ai-import/status', (_req: Request, res: Response) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      photoExtractionAvailable: hasKey,
      smartTextAvailable: hasKey,
      model: PHOTO_IMPORT_GEMINI_MODEL,
    });
  });

  // Strict method guard for photo extraction route
  app.all('/api/ai-import/photo', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      res.status(405).json({ ok: false, code: 'method_not_allowed' });
      return;
    }
    const contentType = (req.headers['content-type'] ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      res.status(400).json({ ok: false, code: 'invalid_content_type' });
      return;
    }
    next();
  });

  // JSON body parser scoped strictly to photo import route (8 MB accommodates 5 MB base64 image)
  app.post(
    '/api/ai-import/photo',
    express.json({ limit: '8mb' }),
    (err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (err) {
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : 400;
        if (status === 413) {
          res.status(413).json({ ok: false, code: 'image_too_large' });
          return;
        }
        res.status(400).json({ ok: false, code: 'invalid_request' });
        return;
      }
      next();
    },
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const result = await handlePhotoImportRequest(req.body as PhotoImportPayload, {
        clientIp,
      });
      res.status(result.status).json(result.body);
    }
  );

  // Strict method guard + JSON route for optional smart text refinement
  app.all('/api/ai-import/smart', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      res.status(405).json({ ok: false, code: 'method_not_allowed' });
      return;
    }
    const contentType = (req.headers['content-type'] ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      res.status(400).json({ ok: false, code: 'invalid_content_type' });
      return;
    }
    next();
  });

  app.post(
    '/api/ai-import/smart',
    express.json({ limit: '512kb' }),
    (err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (err) {
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : 400;
        if (status === 413) {
          res.status(413).json({ ok: false, code: 'input_too_large' });
          return;
        }
        res.status(400).json({ ok: false, code: 'invalid_request' });
        return;
      }
      next();
    },
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const result = await handleSmartTextImportRequest(req.body as SmartTextImportPayload, {
        clientIp,
      });
      res.status(result.status).json(result.body);
    }
  );

  // Public static legal pages (reachable without sign-in in both Preview and production)
  const servePublicStaticPage = (fileName: string) => (_req: Request, res: Response) => {
    const filePath = path.resolve(__dirname, IS_PRODUCTION ? 'dist' : 'public', fileName);
    if (fs.existsSync(filePath)) {
      res.type('text/html; charset=utf-8').sendFile(filePath);
    } else {
      res.status(404).send('Not found.');
    }
  };
  app.get(['/privacy', '/privacy/', '/privacy.html'], servePublicStaticPage('privacy.html'));
  app.get(['/terms', '/terms/', '/terms.html'], servePublicStaticPage('terms.html'));

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MSI LOCK server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
