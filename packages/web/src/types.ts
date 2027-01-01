export interface GuardrailFlag {
  id: string;
  pattern: string;
  location: string;
  excerpt: string;
  severity: "info" | "warning" | "critical";
}

export interface JudgeVerdict {
  id: string;
  model: string;
  rubricName: string;
  score: number;
  verdict: "approve" | "request_changes" | "comment";
  rationale: string;
}

export interface Review {
  id: string;
  repoOwner: string;
  repoName: string;
  prNumber: number;
  prTitle: string;
  prUrl: string;
  createdAt: string;
  riskLevel: "low" | "medium" | "high";
  riskCategories: string[];
  guardrailFlags: GuardrailFlag[];
  judgeVerdicts: JudgeVerdict[];
}
