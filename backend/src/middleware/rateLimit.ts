import type { NextFunction, Request, Response } from "express";

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight zero-dependency in-memory rate limiter with periodic pruning.
 * Replace with Redis/Upstash store before multi-instance production scaling.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  maxEntries?: number;
}) {
  const buckets = new Map<string, Bucket>();
  const maxEntries = options.maxEntries ?? 10_000;

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (now >= bucket.resetAt) buckets.delete(key);
    }
  }, Math.max(30_000, options.windowMs));
  timer.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const current = buckets.get(key);

    if (!current || now >= current.resetAt) {
      if (buckets.size >= maxEntries) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) buckets.delete(oldestKey);
      }
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (current.count >= options.max) {
      const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      res.status(429).json({
        error: "rate_limited",
        message: "Too many requests. Please try again shortly.",
        retryAfterSeconds: retryAfter,
        requestId: req.requestId,
      });
      return;
    }

    current.count += 1;
    next();
  };
}
