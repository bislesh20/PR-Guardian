import { useEffect, useState } from "react";
import type { Review } from "./types.js";

const RISK_COLOR: Record<Review["riskLevel"], string> = {
  low: "#2e7d32",
  medium: "#ed6c02",
  high: "#c62828",
};

export default function App() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selected, setSelected] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/reviews")
      .then((r) => r.json())
      .then(setReviews)
      .catch((e) => setError(String(e)));
  }, []);

  return (
    <div className="app">
      <header>
        <h1>PR Guardian</h1>
        <p className="subtitle">Agentic PR risk review history</p>
      </header>

      {error && <div className="error">Failed to load reviews: {error}</div>}

      <div className="layout">
        <ul className="review-list">
          {reviews.length === 0 && !error && <li className="empty">No reviews yet. Run a review via the CLI.</li>}
          {reviews.map((r) => (
            <li key={r.id} className={r.id === selected?.id ? "active" : ""} onClick={() => setSelected(r)}>
              <div className="row-top">
                <span className="risk-dot" style={{ background: RISK_COLOR[r.riskLevel] }} />
                <span className="title">{r.prTitle}</span>
              </div>
              <div className="row-meta">
                {r.repoOwner}/{r.repoName}#{r.prNumber} · {r.riskCategories.join(", ") || "uncategorized"}
                {r.guardrailFlags.length > 0 && <span className="flag-badge"> ⚠ {r.guardrailFlags.length} guardrail flag(s)</span>}
              </div>
            </li>
          ))}
        </ul>

        <div className="detail">
          {!selected && <p className="empty">Select a review to see judge verdicts and guardrail flags.</p>}
          {selected && (
            <>
              <h2>
                <a href={selected.prUrl} target="_blank" rel="noreferrer">
                  {selected.prTitle}
                </a>
              </h2>
              <p className="risk-line">
                Risk: <strong style={{ color: RISK_COLOR[selected.riskLevel] }}>{selected.riskLevel}</strong> [
                {selected.riskCategories.join(", ")}]
              </p>

              <h3>Judge verdicts</h3>
              {selected.judgeVerdicts.map((v) => (
                <div key={v.id} className="verdict-card">
                  <div className="verdict-header">
                    <strong>{v.model}</strong>
                    <span className={`pill ${v.verdict}`}>{v.verdict}</span>
                    <span className="score">{v.score}/100</span>
                  </div>
                  <p>{v.rationale}</p>
                </div>
              ))}

              <h3>Guardrail flags</h3>
              {selected.guardrailFlags.length === 0 && <p className="empty">None detected.</p>}
              {selected.guardrailFlags.map((f) => (
                <div key={f.id} className={`flag-card ${f.severity}`}>
                  <div className="flag-header">
                    <strong>{f.pattern}</strong>
                    <span className="location">{f.location}</span>
                  </div>
                  <code>{f.excerpt}</code>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
