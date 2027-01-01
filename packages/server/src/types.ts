export interface PullRequestRef {
  owner: string;
  repo: string;
  number: number;
}

export interface DiffFile {
  path: string;
  status: "added" | "modified" | "removed" | "renamed";
  additions: number;
  deletions: number;
  patch: string | undefined;
}

export interface PullRequestData {
  ref: PullRequestRef;
  title: string;
  body: string;
  url: string;
  headSha: string;
  author: string;
  files: DiffFile[];
  comments: Array<{ author: string; body: string }>;
}

export type RiskCategory = "security" | "performance" | "style" | "correctness";
export type RiskLevel = "low" | "medium" | "high";

export interface RiskClassification {
  level: RiskLevel;
  categories: RiskCategory[];
  reasons: string[];
}

export type GuardrailSeverity = "info" | "warning" | "critical";

export interface GuardrailFlag {
  pattern: string;
  location: string;
  excerpt: string;
  severity: GuardrailSeverity;
}

export type JudgeVerdictLabel = "approve" | "request_changes" | "comment";

export interface JudgeVerdict {
  model: string;
  rubricName: string;
  score: number;
  verdict: JudgeVerdictLabel;
  rationale: string;
  raw: unknown;
}

export interface ReviewResult {
  pr: PullRequestData;
  risk: RiskClassification;
  guardrailFlags: GuardrailFlag[];
  verdicts: JudgeVerdict[];
}
