import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load cwd .env first, then fall back to backend/.env when run from monorepo root.
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  DEMO_MODE: z
    .string()
    .optional()
    .transform((v) => v === undefined || v.toLowerCase() === "true"),

  SUPABASE_URL: z.string().optional().default(""),
  SUPABASE_ANON_KEY: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  SUPABASE_CERTIFICATES_BUCKET: z.string().default("certificates"),

  TAVILY_API_KEY: z.string().optional().default(""),
  TAVILY_DAILY_BUDGET: z.coerce.number().int().nonnegative().default(25),
  TAVILY_MONTHLY_BUDGET: z.coerce.number().int().nonnegative().default(750),

  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  GEMINI_DAILY_BUDGET: z.coerce.number().int().nonnegative().default(50),
  GEMINI_MONTHLY_BUDGET: z.coerce.number().int().nonnegative().default(1000),

  DISCOVERY_CACHE_TTL_HOURS: z.coerce.number().int().positive().default(12),
  EVENT_ARCHIVE_AFTER_DAYS: z.coerce.number().int().positive().default(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const integrationStatus = {
  supabaseConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY),
  supabaseAdminConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
  tavilyConfigured: Boolean(env.TAVILY_API_KEY),
  geminiConfigured: Boolean(env.GEMINI_API_KEY),
} as const;
