import type { NextFunction, Request, Response } from 'express';

/**
 * Sets defensive HTTP security headers on every API response.
 */
export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()'
  );
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains'
  );
  next();
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const globalBuckets = new Map<string, RateBucket>();

/**
 * Sliding-window IP rate limiter (general API protection).
 */
export function apiRateLimitMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const ip = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
  const now = Date.now();
  const windowMs = 60_000; // 1 minute
  const maxRequests = Number(process.env.API_RATE_LIMIT_PER_MIN ?? 240);

  const existing = globalBuckets.get(ip);
  if (!existing || now > existing.resetAt) {
    globalBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }

  existing.count += 1;
  if (existing.count > maxRequests) {
    res.setHeader('Retry-After', String(Math.ceil((existing.resetAt - now) / 1000)));
    return res.status(429).json({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'API rate limit exceeded. Please wait before retrying.',
    });
  }

  return next();
}
