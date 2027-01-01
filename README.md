# PR Guardian

An agentic code-review / PR risk-assessment tool. Given a GitHub pull request, it:

1. Fetches the diff, description, and comments.
2. Scans that content for **prompt-injection** attempts aimed at an LLM reviewer (instruction
   overrides, role hijacks, "always approve this" coercion, etc).
3. Runs a rule-based **risk classifier** (security / performance / style / correctness, low/medium/high).
4. Sends the diff to an **LLM-as-judge** (Claude, via a fixed rubric) for a score, verdict, and rationale.
5. Persists the result to Postgres and serves it to a React dashboard.

The same steps are also exposed as **MCP tools** (`packages/server/src/mcp/server.ts`) so any
MCP-capable orchestrator can drive the review interactively instead of via the fixed pipeline.

## Project layout

```
packages/
  server/   Node + TypeScript backend: GitHub client, guardrails, risk classifier,
            LLM judge, orchestrator, MCP tool server, eval harness, dashboard API.
  web/      React + Vite dashboard for review history.
```

## Setup

1. **Install dependencies** (from the repo root):
   ```
   npm install
   ```
2. **Start Postgres** (Docker required):
   ```
   docker compose up -d
   ```
3. **Configure environment**: copy `.env.example` to `.env` and fill in:
   - `GITHUB_TOKEN` — a GitHub personal access token with `repo` read scope, used to fetch PR diffs/comments.
   - `ANTHROPIC_API_KEY` — used by the LLM-as-judge layer.
   - `DATABASE_URL` — defaults to the docker-compose Postgres instance; change if you're using your own.
4. **Run the DB migration**:
   ```
   npm run db:migrate --workspace=packages/server
   ```

## Usage

**Review a PR from the CLI** (no webhook needed):
```
npm run review --workspace=packages/server -- <owner>/<repo> <pr-number>
```

**Run the eval harness** (checks the rule-based guardrails/classifier against fixtures; add `--llm`
to also score the real judge model against a handful of fixtures, which costs API credits):
```
npm run eval --workspace=packages/server
npm run eval --workspace=packages/server -- --llm
```

**Start the dashboard**:
```
npm run dev:server   # API on :4000
npm run dev:web      # Vite dev server on :5173, proxies /api to :4000
```

**Run the MCP tool server** (stdio transport, for use from an MCP client):
```
npx tsx packages/server/src/mcp/server.ts
```

## Not yet built

- Live GitHub webhook listener / GitHub App registration (currently manual/CLI-triggered only).
- Multi-model judge comparison (currently Claude-only; the judge layer is structured so adding
  another provider is a new file in `src/judge/` plus another branch in the orchestrator).
