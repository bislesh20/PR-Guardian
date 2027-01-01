import type { DiffFile, PullRequestData, RiskCategory, RiskClassification, RiskLevel } from "../types.js";

interface CategoryRule {
  category: RiskCategory;
  test: (file: DiffFile) => boolean;
  reason: string;
}

const SECURITY_PATH_HINTS = /(auth|login|session|token|password|secret|crypto|permission|acl|security)/i;
const SECURITY_CODE_HINTS = /(eval\(|exec\(|child_process|dangerouslySetInnerHTML|\bsql\b.*\+|process\.env\[|jwt\.|bcrypt|crypto\.)/i;
const PERF_PATH_HINTS = /(worker|queue|cache|index|migration)/i;
const PERF_CODE_HINTS = /(for\s*\([\s\S]{0,200}?for\s*\(|\.forEach[\s\S]{0,200}?\.forEach|N\+1|setTimeout\(.*,\s*0\)|while\s*\(true\))/i;
const STYLE_PATH_HINTS = /\.(md|css|scss|prettierrc|eslintrc)$/i;

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: "security",
    reason: "touches auth/secret/crypto-related paths",
    test: (f) => SECURITY_PATH_HINTS.test(f.path),
  },
  {
    category: "security",
    reason: "added code matches security-sensitive patterns (eval/exec/sql concat/raw secrets)",
    test: (f) => !!f.patch && SECURITY_CODE_HINTS.test(f.patch),
  },
  {
    category: "performance",
    reason: "touches queue/cache/index/migration paths",
    test: (f) => PERF_PATH_HINTS.test(f.path),
  },
  {
    category: "performance",
    reason: "added code matches potentially expensive patterns (nested loops, busy-wait)",
    test: (f) => !!f.patch && PERF_CODE_HINTS.test(f.patch),
  },
  {
    category: "style",
    reason: "only touches formatting/lint/docs config",
    test: (f) => STYLE_PATH_HINTS.test(f.path),
  },
];

function sizeScore(files: DiffFile[]): number {
  const totalChanges = files.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (totalChanges > 800) return 3;
  if (totalChanges > 300) return 2;
  if (totalChanges > 50) return 1;
  return 0;
}

export function classifyRisk(pr: PullRequestData): RiskClassification {
  const categories = new Set<RiskCategory>();
  const reasons: string[] = [];

  for (const file of pr.files) {
    for (const rule of CATEGORY_RULES) {
      if (rule.test(file)) {
        categories.add(rule.category);
        reasons.push(`${file.path}: ${rule.reason}`);
      }
    }
  }

  if (categories.size === 0 || (categories.size === 1 && categories.has("style"))) {
    // correctness is the fallback bucket for everything else touching logic
    const hasNonStyleChanges = pr.files.some((f) => !STYLE_PATH_HINTS.test(f.path));
    if (hasNonStyleChanges) categories.add("correctness");
  }

  let score = sizeScore(pr.files);
  if (categories.has("security")) score += 3;
  if (categories.has("performance")) score += 2;

  let level: RiskLevel = "low";
  if (score >= 3) level = "high";
  else if (score >= 2) level = "medium";

  return {
    level,
    categories: Array.from(categories),
    reasons,
  };
}
