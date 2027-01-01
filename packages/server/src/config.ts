import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Copy .env.example to .env and fill it in.`
    );
  }
  return value;
}

// Keys are validated lazily (on first access) rather than at import time, so modules that
// only need some of them — e.g. the deterministic eval checks, which touch neither GitHub
// nor the DB — can run without every key being configured.
export const config = {
  get githubToken() {
    return required("GITHUB_TOKEN");
  },
  get anthropicApiKey() {
    return required("ANTHROPIC_API_KEY");
  },
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  port: Number(process.env.PORT ?? 4000),
  judgeModels: (process.env.JUDGE_MODELS ?? "claude-sonnet-5-6")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean),
};
