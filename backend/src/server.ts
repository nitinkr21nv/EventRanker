import { createApp } from "./app.js";
import { env, integrationStatus } from "./config/env.js";

const app = createApp();
const server = app.listen(env.PORT, () => {
  const mode = env.DEMO_MODE || !integrationStatus.supabaseConfigured ? "demo-offline" : "live";
  console.log(
    `EventRanker API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, mode=${mode})`
  );
});

function shutdown(signal: string) {
  console.log(`Received ${signal}. Closing EventRanker API server...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
