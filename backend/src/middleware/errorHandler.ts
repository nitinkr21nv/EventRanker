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
  const isTimeout = err.name === "TimeoutError" || err.name === "AbortError";
  const status = isTimeout ? 504 : 500;

  // Structured JSON log without tokens, env vars, or request bodies
  console.error(
    JSON.stringify({
      level: "error",
      ts: new Date().toISOString(),
      requestId: req.requestId ?? null,
      method: req.method,
      path: req.path,
      errorName: err.name || "Error",
      status,
      message: err.message,
    })
  );

  res.status(status).json({
    error: isTimeout ? "upstream_timeout" : "internal_error",
    message: isTimeout
      ? "Upstream service timed out. Please retry shortly."
      : isProd
        ? "An unexpected error occurred."
        : err.message,
    requestId: req.requestId,
  });
}
