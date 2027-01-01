import { runReview } from "./orchestrator.js";

function parseArgs(argv: string[]): { owner: string; repo: string; number: number } {
  // Usage: npm run review -- owner/repo 123
  const [slug, numberArg] = argv;
  if (!slug || !numberArg) {
    throw new Error("Usage: npm run review --workspace=packages/server -- <owner>/<repo> <pr-number>");
  }
  const [owner, repo] = slug.split("/");
  if (!owner || !repo) throw new Error(`Expected "<owner>/<repo>", got "${slug}"`);
  const number = Number(numberArg);
  if (!Number.isInteger(number)) throw new Error(`Expected an integer PR number, got "${numberArg}"`);
  return { owner, repo, number };
}

async function main() {
  const ref = parseArgs(process.argv.slice(2));
  console.log(`Reviewing ${ref.owner}/${ref.repo}#${ref.number}...`);
  const result = await runReview(ref);

  console.log(`\nRisk: ${result.risk.level} [${result.risk.categories.join(", ")}]`);
  for (const reason of result.risk.reasons) console.log(`  - ${reason}`);

  if (result.guardrailFlags.length > 0) {
    console.log(`\nGuardrail flags (${result.guardrailFlags.length}):`);
    for (const flag of result.guardrailFlags) {
      console.log(`  [${flag.severity}] ${flag.pattern} @ ${flag.location}: "${flag.excerpt}"`);
    }
  } else {
    console.log("\nNo guardrail flags.");
  }

  console.log(`\nJudge verdicts:`);
  for (const v of result.verdicts) {
    console.log(`  ${v.model}: ${v.verdict} (${v.score}/100) — ${v.rationale}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
