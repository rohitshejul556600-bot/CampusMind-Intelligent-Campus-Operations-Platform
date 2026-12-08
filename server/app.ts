import express, { type Express, type Request } from 'express';
import helmet from 'helmet';
import { SERVER_CONFIG } from './config/constants.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { createApiRouter } from './routes/apiRoutes.ts';

const MUTATION_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isAllowedMutationOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const allowedHosts = new Set<string>();

    const forwardedHost = req.headers['x-forwarded-host'];
    if (typeof forwardedHost === 'string' && forwardedHost.trim()) {
      allowedHosts.add(forwardedHost.split(',')[0].trim().toLowerCase());
    }
    if (typeof req.headers.host === 'string' && req.headers.host.trim()) {
      allowedHosts.add(req.headers.host.trim().toLowerCase());
    }
    const appUrl = process.env.APP_URL?.trim();
    if (appUrl && appUrl !== 'MY_APP_URL') {
      try {
        allowedHosts.add(new URL(appUrl).host.toLowerCase());
      } catch {
        // Ignore malformed APP_URL
      }
    }

    return allowedHosts.has(originHost);
  } catch {
    return false;
  }
}

export function createApp(): Express {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com'],
              imgSrc: ["'self'", 'data:', 'blob:'],
              connectSrc: [
                "'self'",
                'https://*.googleapis.com',
                'https://*.firebaseio.com',
                'https://*.firebaseapp.com',
                'wss://*.firebaseio.com',
              ],
              frameSrc: ["'self'"],
              formAction: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ['*'], // Allows preview inside AI Studio iframe
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false, // Allows preview inside AI Studio iframe
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: SERVER_CONFIG.jsonBodyLimit }));

  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (MUTATION_HTTP_METHODS.has(req.method) && !isAllowedMutationOrigin(req)) {
      res.status(403).json({
        error: 'Cross-origin API mutation blocked.',
      });
      return;
    }
    next();
  });

  app.use('/api', createApiRouter());

  app.use(errorHandler);

  return app;
}
