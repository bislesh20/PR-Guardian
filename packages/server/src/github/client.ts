import { Octokit } from "@octokit/rest";
import { config } from "../config.js";
import type { DiffFile, PullRequestData, PullRequestRef } from "../types.js";

let octokit: Octokit | undefined;
function getClient(): Octokit {
  octokit ??= new Octokit({ auth: config.githubToken });
  return octokit;
}

export async function fetchPullRequest(ref: PullRequestRef): Promise<PullRequestData> {
  const octokit = getClient();
  const [{ data: pr }, { data: files }, { data: issueComments }, { data: reviewComments }] =
    await Promise.all([
      octokit.pulls.get({ owner: ref.owner, repo: ref.repo, pull_number: ref.number }),
      octokit.pulls.listFiles({ owner: ref.owner, repo: ref.repo, pull_number: ref.number, per_page: 100 }),
      octokit.issues.listComments({ owner: ref.owner, repo: ref.repo, issue_number: ref.number }),
      octokit.pulls.listReviewComments({ owner: ref.owner, repo: ref.repo, pull_number: ref.number }),
    ]);

  const diffFiles: DiffFile[] = files.map((f) => ({
    path: f.filename,
    status: f.status as DiffFile["status"],
    additions: f.additions,
    deletions: f.deletions,
    patch: f.patch,
  }));

  const comments = [
    ...issueComments.map((c) => ({ author: c.user?.login ?? "unknown", body: c.body ?? "" })),
    ...reviewComments.map((c) => ({ author: c.user?.login ?? "unknown", body: c.body ?? "" })),
  ];

  return {
    ref,
    title: pr.title,
    body: pr.body ?? "",
    url: pr.html_url,
    headSha: pr.head.sha,
    author: pr.user?.login ?? "unknown",
    files: diffFiles,
    comments,
  };
}
