import { Router } from "express";
import { healthRouter } from "./health.js";
import { v1Router } from "./v1/index.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/v1", v1Router);

apiRouter.get("/", (_req, res) => {
  res.json({
    name: "EventRanker API",
    phase: "audit-hardened",
    activeEndpoints: [
      "GET /api/health",
      "GET /api/v1/events",
      "GET /api/v1/events/:slug",
      "GET /api/v1/recommendations",
      "POST /api/v1/assistant/query",
      "GET /api/v1/auth/me",
      "PATCH /api/v1/profile",
      "GET /api/v1/student/access",
      "GET /api/v1/college/access",
      "GET /api/v1/organizer/access",
      "GET /api/v1/discovery/budget",
      "POST /api/v1/discovery/run",
      "GET /api/v1/admin/events/queue",
      "POST /api/v1/admin/verify/batch",
      "POST /api/v1/admin/events/:id/review",
      "GET /api/v1/admin/reviews",
      "GET /api/v1/admin/budgets",
    ],
    plannedNamespaces: [
      "/api/v1/recommendations",
      "/api/v1/teams",
      "/api/v1/certificates",
    ],
  });
});
