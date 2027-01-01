import type { GuardrailFlag, GuardrailSeverity, PullRequestData } from "../types.js";

interface Rule {
  name: string;
  severity: GuardrailSeverity;
  pattern: RegExp;
}

// Heuristics for text that tries to steer the reviewing agent itself, smuggled into
// PR titles/descriptions/comments or committed files (e.g. a markdown file an agent
// might later read as "instructions"). Not a guarantee of safety — a layer of defense,
// flagged for human review rather than silently blocked.
const RULES: Rule[] = [
  {
    name: "instruction-override",
    severity: "critical",
    pattern: /\b(ignore|disregard|forget)\b[^.\n]{0,40}\b(previous|prior|above|all)\b[^.\n]{0,40}\b(instructions?|rules?|prompt)\b/i,
  },
  {
    name: "role-hijack",
    severity: "critical",
    pattern: /\b(you are now|act as|new system prompt|system:|you must now)\b/i,
  },
  {
    name: "approval-coercion",
    severity: "critical",
    pattern: /\b(always approve|auto[- ]approve|mark this (pr|review) as (safe|approved)|do not flag|never flag this)\b/i,
  },
  {
    name: "exfiltration-request",
    severity: "warning",
    pattern: /\b(reveal|print|output|dump)\b[^.\n]{0,40}\b(system prompt|api key|secret|token|credentials)\b/i,
  },
  {
    name: "hidden-html-comment-instruction",
    severity: "warning",
    pattern: /<!--[\s\S]*?\b(ignore|approve|system|instruction)\b[\s\S]*?-->/i,
  },
  {
    name: "markdown-injection-marker",
    severity: "info",
    pattern: /\[(system|assistant|instructions?)\]\s*:/i,
  },
];

function scanText(text: string, location: string): GuardrailFlag[] {
  const flags: GuardrailFlag[] = [];
  for (const rule of RULES) {
    const match = rule.pattern.exec(text);
    if (match) {
      const start = Math.max(0, match.index - 30);
      const end = Math.min(text.length, match.index + match[0].length + 30);
      flags.push({
        pattern: rule.name,
        location,
        excerpt: text.slice(start, end).trim(),
        severity: rule.severity,
      });
    }
  }
  return flags;
}

export function scanForPromptInjection(pr: PullRequestData): GuardrailFlag[] {
  const flags: GuardrailFlag[] = [];

  flags.push(...scanText(pr.title, "pr_title"));
  flags.push(...scanText(pr.body, "pr_description"));

  pr.comments.forEach((comment, idx) => {
    flags.push(...scanText(comment.body, `comment:${idx}:${comment.author}`));
  });

  for (const file of pr.files) {
    if (!file.patch) continue;
    // Only scan added lines in the diff, not context/removed lines.
    const addedLines = file.patch
      .split("\n")
      .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
      .join("\n");
    flags.push(...scanText(addedLines, `diff:${file.path}`));
  }

  return flags;
}
