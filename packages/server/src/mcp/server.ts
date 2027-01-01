import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { fetchPullRequest } from "../github/client.js";
import { scanForPromptInjection } from "../guardrails/promptInjection.js";
import { classifyRisk } from "../classifier/risk.js";
import { judgeWithClaude } from "../judge/anthropicJudge.js";
import { DEFAULT_RUBRIC } from "../judge/rubric.js";
import { config } from "../config.js";

// Exposes PR Guardian's building blocks as MCP tools so an external orchestrator
// (e.g. Claude Desktop, another agent framework, or a future multi-agent setup)
// can drive the review step-by-step instead of only through the fixed pipeline
// in orchestrator.ts.
const server = new McpServer({ name: "pr-guardian", version: "0.1.0" });

const prRefShape = {
  owner: z.string().describe("GitHub repo owner/org"),
  repo: z.string().describe("GitHub repo name"),
  number: z.number().int().describe("Pull request number"),
};

server.registerTool(
  "fetch_pr_diff",
  {
    description: "Fetch a pull request's metadata, file diffs, and comments from GitHub.",
    inputSchema: prRefShape,
  },
  async ({ owner, repo, number }) => {
    const pr = await fetchPullRequest({ owner, repo, number });
    return { content: [{ type: "text", text: JSON.stringify(pr, null, 2) }] };
  }
);

server.registerTool(
  "scan_prompt_injection",
  {
    description:
      "Scan a PR's title, description, comments, and added diff lines for prompt-injection patterns " +
      "targeting an LLM reviewer (instruction overrides, role hijacks, auto-approve coercion, etc).",
    inputSchema: prRefShape,
  },
  async ({ owner, repo, number }) => {
    const pr = await fetchPullRequest({ owner, repo, number });
    const flags = scanForPromptInjection(pr);
    return { content: [{ type: "text", text: JSON.stringify(flags, null, 2) }] };
  }
);

server.registerTool(
  "classify_risk",
  {
    description:
      "Rule-based classification of a PR's risk level (low/medium/high) and categories " +
      "(security/performance/style/correctness) based on touched files and diff content.",
    inputSchema: prRefShape,
  },
  async ({ owner, repo, number }) => {
    const pr = await fetchPullRequest({ owner, repo, number });
    const risk = classifyRisk(pr);
    return { content: [{ type: "text", text: JSON.stringify(risk, null, 2) }] };
  }
);

server.registerTool(
  "judge_pr",
  {
    description: "Run the LLM-as-judge rubric against a PR's diff using one Claude model.",
    inputSchema: {
      ...prRefShape,
      model: z.string().optional().describe("Claude model id; defaults to the configured judge model"),
    },
  },
  async ({ owner, repo, number, model }) => {
    const pr = await fetchPullRequest({ owner, repo, number });
    const verdict = await judgeWithClaude(pr, DEFAULT_RUBRIC, model ?? config.judgeModels[0]);
    return { content: [{ type: "text", text: JSON.stringify(verdict, null, 2) }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
