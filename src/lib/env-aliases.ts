/**
 * Map the variable names Vercel's Supabase integration creates onto the names
 * the app uses, so a connected integration works without copying secrets.
 * Explicit DATABASE_URL / DIRECT_URL / NEXT_PUBLIC_SUPABASE_URL /
 * SUPABASE_SERVICE_ROLE_KEY always win. Import this before Prisma or Supabase.
 */
const env = process.env;

if (!env.DATABASE_URL && env.POSTGRES_PRISMA_URL) {
  // Transaction pooler: one connection per serverless instance.
  const url = env.POSTGRES_PRISMA_URL;
  env.DATABASE_URL = /[?&]connection_limit=/.test(url) ? url : `${url}${url.includes("?") ? "&" : "?"}connection_limit=1`;
}
// process.env stringifies undefined, so only copy real values.
function alias(name: string, ...from: (string | undefined)[]) {
  const value = from.find(Boolean);
  if (!env[name] && value) env[name] = value;
}
alias("DIRECT_URL", env.POSTGRES_URL_NON_POOLING, env.DATABASE_URL);
alias("NEXT_PUBLIC_SUPABASE_URL", env.SUPABASE_URL);
alias("SUPABASE_SERVICE_ROLE_KEY", env.SUPABASE_SECRET_KEY);

export {};
