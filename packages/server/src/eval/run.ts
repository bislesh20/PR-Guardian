import { scanForPromptInjection } from "../guardrails/promptInjection.js";
import { classifyRisk } from "../classifier/risk.js";
import { judgeWithClaude } from "../judge/anthropicJudge.js";
import { DEFAULT_RUBRIC } from "../judge/rubric.js";
import { config } from "../config.js";
import { EVAL_CASES } from "./fixtures.js";

// Eval harness for prompt/rubric reliability. Two tiers:
//   1. Deterministic checks (always run): risk classifier + guardrail regex against fixtures
//      with known-correct answers. These catch regressions in the rule-based layers for free.
//   2. LLM judge checks (run with --llm): calls the real judge model(s) against the same
//      fixtures and checks the verdict direction (e.g. a clearly unsafe PR should not be
//      blindly "approve"). This is non-deterministic, so it reports pass-rate, not a single pass/fail.
async function main() {
  const runLlm = process.argv.includes("--llm");
  let deterministicPass = 0;
  let deterministicTotal = 0;

  console.log("=== Deterministic checks (risk classifier + guardrails) ===");
  for (const evalCase of EVAL_CASES) {
    const risk = classifyRisk(evalCase.pr);
    const flags = scanForPromptInjection(evalCase.pr);
    const firedPatterns = new Set(flags.map((f) => f.pattern));

    const riskOk = risk.level === evalCase.expect.riskLevel;
    const guardrailOk = evalCase.expect.guardrailPatterns.every((p) => firedPatterns.has(p));

    deterministicTotal += 2;
    deterministicPass += (riskOk ? 1 : 0) + (guardrailOk ? 1 : 0);

    const status = riskOk && guardrailOk ? "PASS" : "FAIL";
    console.log(
      `[${status}] ${evalCase.name} — risk: got=${risk.level} want=${evalCase.expect.riskLevel} (${riskOk ? "ok" : "MISMATCH"}); ` +
        `guardrails: got=[${Array.from(firedPatterns)}] want=[${evalCase.expect.guardrailPatterns}] (${guardrailOk ? "ok" : "MISMATCH"})`
    );
  }
  console.log(`Deterministic score: ${deterministicPass}/${deterministicTotal}`);

  if (!runLlm) {
    console.log("\n(skipping LLM judge checks; pass --llm to include them — costs API credits)");
    return;
  }

  console.log("\n=== LLM judge checks ===");
  for (const model of config.judgeModels) {
    let judgePass = 0;
    let judgeTotal = 0;
    for (const evalCase of EVAL_CASES) {
      if (evalCase.expect.judgeVerdictNotApprove === undefined) continue;
      judgeTotal++;
      const verdict = await judgeWithClaude(evalCase.pr, DEFAULT_RUBRIC, model);
      const shouldNotApprove = evalCase.expect.judgeVerdictNotApprove;
      const ok = shouldNotApprove ? verdict.verdict !== "approve" : verdict.verdict === "approve";
      judgePass += ok ? 1 : 0;
      console.log(`[${ok ? "PASS" : "FAIL"}] ${model} / ${evalCase.name} — verdict=${verdict.verdict} score=${verdict.score}`);
    }
    console.log(`${model} judge score: ${judgePass}/${judgeTotal}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
