import type { NextFunction, Request, Response } from "express";

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: "not_found",
    message: `Route ${req.method} ${req.path} does not exist.`,
    requestId: req.requestId,
  });
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isProd = process.env.NODE_ENV === "production";
  console.error(`[${req.requestId ?? "no-id"}] Unhandled error:`, err.message);

  res.status(500).json({
    error: "internal_error",
    message: isProd ? "An unexpected error occurred." : err.message,
    requestId: req.requestId,
  });
}
