"use client";

import { useState } from "react";

const MIN_CHARS = 50;
const MAX_CHARS = 15000;

const SAMPLE_JOB = `Senior Backend Engineer (Node.js / TypeScript)

We are looking for a Backend Engineer with 3+ years of experience building scalable REST APIs and background job pipelines.

Requirements:
- Strong TypeScript and Node.js (NestJS or Express)
- PostgreSQL schema design, migrations, and query optimization
- Experience with Redis caching and message queues (BullMQ or RabbitMQ)
- Payment gateway integrations (Stripe) and webhook handling
- Docker and CI/CD with GitHub Actions

Nice to have:
- Experience integrating LLM / AI model APIs
- Load testing with k6`;

export default function Home() {
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const trimmedLength = jobDescription.trim().length;
  const canSubmit =
    !loading && trimmedLength >= MIN_CHARS && jobDescription.length <= MAX_CHARS;

  async function handleAnalyze() {
    if (!canSubmit) return;

    setError("");
    setResult("");
    setCopied(false);
    setLoading(true);

    try {
      const response = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Something went wrong while analyzing.");
        return;
      }

      setResult(data.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleAnalyze();
    }
  }

  async function handleCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const wordCount = result ? result.trim().split(/\s+/).length : 0;

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                <path d="m9 14 2 2 4-4" />
              </svg>
            </div>
            <div>
              <h1 className="brand-title">Job Helper</h1>
              <p className="brand-subtitle">
                Honest CV-to-job match analysis powered by Gemini
              </p>
            </div>
          </div>

          <div className="status-pill">
            <span className="status-dot" aria-hidden="true" />
            <span>CV loaded (data/cv.md)</span>
          </div>
        </div>
      </header>

      <main className="workspace">
        <div className="workspace-grid">
          {/* Left Column: Job Description Input */}
          <section className="card" aria-labelledby="input-heading">
            <div className="card-header">
              <h2 id="input-heading" className="card-title">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                  <path d="M16 13H8" />
                  <path d="M16 17H8" />
                </svg>
                Job Description
              </h2>

              <div className="card-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setJobDescription(SAMPLE_JOB);
                    setError("");
                  }}
                  disabled={loading}
                >
                  Load sample
                </button>
                {jobDescription.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setJobDescription("");
                      setError("");
                    }}
                    disabled={loading}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <label htmlFor="job-description" className="field-label">
              Paste the full job posting below
            </label>
            <textarea
              id="job-description"
              className="job-textarea"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Paste responsibilities, requirements, and tech stack..."
              maxLength={MAX_CHARS}
            />

            <div className="field-meta">
              <span>
                {trimmedLength < MIN_CHARS
                  ? `${MIN_CHARS - trimmedLength} more characters required`
                  : "Ready to analyze"}
              </span>
              <span
                className={`char-count ${
                  trimmedLength >= MIN_CHARS ? "char-count--valid" : ""
                }`}
              >
                {jobDescription.length.toLocaleString()} /{" "}
                {MAX_CHARS.toLocaleString()}
              </span>
            </div>

            <div className="form-footer">
              <span className="shortcut-hint">
                Press <kbd className="kbd">Ctrl</kbd> +{" "}
                <kbd className="kbd">Enter</kbd> to run
              </span>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAnalyze}
                disabled={!canSubmit}
              >
                {loading ? (
                  <>
                    <svg
                      className="spinner"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                    Analyzing...
                  </>
                ) : (
                  <>
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="11" cy="11" r="8" />
                      <path d="m21 21-4.3-4.3" />
                    </svg>
                    Analyze Match
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Right Column: Match Analysis Output */}
          <section
            className="card result-panel"
            aria-labelledby="result-heading"
            aria-live="polite"
          >
            <div className="card-header">
              <h2 id="result-heading" className="card-title">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 3v18h18" />
                  <path d="m19 9-5 5-4-4-3 3" />
                </svg>
                Match Analysis
              </h2>

              {result && (
                <div className="card-actions">
                  <span className="word-badge">{wordCount} words</span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCopy}
                  >
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div className="alert-error" role="alert">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{ flexShrink: 0, marginTop: 2 }}
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {loading && (
              <div className="skeleton-stack">
                <div className="skeleton-status">
                  <svg
                    className="spinner"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                  <span>Comparing requirements against your CV...</span>
                </div>
                <div className="skeleton-line skeleton-line--med" />
                <div className="skeleton-line skeleton-line--full" />
                <div className="skeleton-line skeleton-line--full" />
                <div className="skeleton-line skeleton-line--short" />
                <div className="skeleton-line skeleton-line--full" />
                <div className="skeleton-line skeleton-line--med" />
              </div>
            )}

            {!loading && result && <div className="result-body">{result}</div>}

            {!loading && !result && (
              <div className="empty-state">
                <p className="empty-lead">
                  Your fit assessment will appear here. The model compares the
                  posting against your CV without inflating your match.
                </p>

                <ol className="steps-list">
                  <li className="step-item">
                    <span className="step-badge">1</span>
                    <div>
                      <div className="step-title">Paste job requirements</div>
                      <div className="step-desc">
                        Include skills, experience level, and stack details (or
                        click &ldquo;Load sample&rdquo;).
                      </div>
                    </div>
                  </li>
                  <li className="step-item">
                    <span className="step-badge">2</span>
                    <div>
                      <div className="step-title">Isolated data evaluation</div>
                      <div className="step-desc">
                        Job text is wrapped in delimiters and treated strictly as
                        data.
                      </div>
                    </div>
                  </li>
                  <li className="step-item">
                    <span className="step-badge">3</span>
                    <div>
                      <div className="step-title">Honest fit breakdown</div>
                      <div className="step-desc">
                        See matching skills, missing gaps, concerns, and overall
                        fit.
                      </div>
                    </div>
                  </li>
                </ol>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
