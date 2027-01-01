import { fetchPullRequest } from "./github/client.js";
import { scanForPromptInjection } from "./guardrails/promptInjection.js";
import { classifyRisk } from "./classifier/risk.js";
import { judgeWithClaude } from "./judge/anthropicJudge.js";
import { DEFAULT_RUBRIC } from "./judge/rubric.js";
import { config } from "./config.js";
import { prisma } from "./db/client.js";
import type { PullRequestRef, ReviewResult } from "./types.js";

// The orchestrator is the single place that sequences the agent's steps:
// fetch -> guardrail scan -> rule-based risk classification -> LLM judge(s) -> persist.
// Guardrail flags are surfaced alongside judge verdicts rather than short-circuiting the
// review, since a human should see both the suspicious content and the model's take on it.
export async function runReview(ref: PullRequestRef): Promise<ReviewResult> {
  const pr = await fetchPullRequest(ref);

  const guardrailFlags = scanForPromptInjection(pr);
  const risk = classifyRisk(pr);

  const verdicts = await Promise.all(
    config.judgeModels.map((model) => judgeWithClaude(pr, DEFAULT_RUBRIC, model))
  );

  await persistReview({ pr, risk, guardrailFlags, verdicts });

  return { pr, risk, guardrailFlags, verdicts };
}

async function persistReview(result: ReviewResult) {
  const { pr, risk, guardrailFlags, verdicts } = result;
  await prisma.review.create({
    data: {
      repoOwner: pr.ref.owner,
      repoName: pr.ref.repo,
      prNumber: pr.ref.number,
      prTitle: pr.title,
      prUrl: pr.url,
      headSha: pr.headSha,
      riskLevel: risk.level,
      riskCategories: risk.categories,
      guardrailFlags: {
        create: guardrailFlags.map((f) => ({
          pattern: f.pattern,
          location: f.location,
          excerpt: f.excerpt,
          severity: f.severity,
        })),
      },
      judgeVerdicts: {
        create: verdicts.map((v) => ({
          model: v.model,
          rubricName: v.rubricName,
          score: v.score,
          verdict: v.verdict,
          rationale: v.rationale,
          rawResponse: JSON.parse(JSON.stringify(v.raw)),
        })),
      },
    },
  });
}
