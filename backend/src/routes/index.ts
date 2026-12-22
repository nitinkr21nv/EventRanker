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
      "GET/POST/DELETE /api/v1/student/bookmarks",
      "GET/POST/PATCH /api/v1/student/participations",
      "GET /api/v1/student/achievements",
      "GET/POST /api/v1/student/approvals",
      "GET/POST /api/v1/student/certificates",
      "POST /api/v1/student/certificates/upload-url",
      "GET /api/v1/student/certificates/:id/signed-url",
      "GET/POST /api/v1/teams",
      "POST /api/v1/teams/:id/join",
      "GET /api/v1/college/students",
      "PATCH /api/v1/college/students/:id/authorize",
      "GET/POST /api/v1/college/notices",
      "GET/PATCH /api/v1/college/approvals",
      "GET/POST/PATCH /api/v1/organizer/events",
      "GET /api/v1/organizer/events/:id/reviews",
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
