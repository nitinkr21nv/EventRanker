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
      "GET /api/v1/auth/me",
      "GET /api/v1/admin/budgets",
    ],
    plannedNamespaces: [
      "/api/v1/discovery",
      "/api/v1/recommendations",
      "/api/v1/student",
      "/api/v1/teams",
      "/api/v1/certificates",
      "/api/v1/college",
    ],
  });
});
