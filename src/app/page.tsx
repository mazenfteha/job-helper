"use client";

import { useRef, useState } from "react";

const MIN_CHARS = 50;
const MAX_CHARS = 15000;

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

type SseEvent =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

const SUGGESTED_QUESTIONS = [
  "What are my biggest gaps for this role?",
  "Give me 3 likely interview questions based on this job",
  "How should I tailor my CV summary for this posting?",
];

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

  // Follow-up chat state (Sprint 2)
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatStreaming, setChatStreaming] = useState(false);
  const [chatError, setChatError] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);

  const trimmedLength = jobDescription.trim().length;
  const hasValidJob = trimmedLength >= MIN_CHARS && jobDescription.length <= MAX_CHARS;
  const canSubmit = !loading && hasValidJob;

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

  async function sendChatMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || !hasValidJob || chatStreaming) return;

    setChatError("");
    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", text: trimmed },
    ];
    // Add an empty model turn that we will append streamed deltas into
    setMessages([...nextMessages, { role: "model", text: "" }]);
    setChatInput("");
    setChatStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobText: jobDescription,
          messages: nextMessages,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `Request failed (${response.status})`);
      }

      if (!response.body) {
        throw new Error("Response body is empty");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        // Keep the last partial frame in the buffer until the next chunk arrives
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          if (!frame.startsWith("data: ")) continue;
          const event = JSON.parse(frame.slice(6)) as SseEvent;

          if (event.type === "delta") {
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === "model") {
                updated[updated.length - 1] = {
                  ...last,
                  text: last.text + event.text,
                };
              }
              return updated;
            });
          } else if (event.type === "error") {
            throw new Error(event.message);
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // User intentionally stopped streaming
        return;
      }
      setChatError(err instanceof Error ? err.message : "Streaming failed");
      // Remove empty trailing model placeholder if nothing was streamed
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === "model" && last.text === "") {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      abortControllerRef.current = null;
      setChatStreaming(false);
    }
  }

  function handleStopStreaming() {
    abortControllerRef.current?.abort();
  }

  function handleChatSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendChatMessage(chatInput);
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
                Honest CV-to-job match analysis &amp; streaming Q&amp;A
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
                  disabled={loading || chatStreaming}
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
                      setMessages([]);
                      setChatError("");
                    }}
                    disabled={loading || chatStreaming}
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

        {/* Full-Width Follow-up Streaming Chat (Sprint 2) */}
        <section
          className="card chat-section"
          aria-labelledby="chat-heading"
          aria-live="polite"
        >
          <div className="card-header">
            <h2 id="chat-heading" className="card-title">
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
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Follow-up Chat (Streaming)
            </h2>

            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setMessages([]);
                  setChatError("");
                }}
                disabled={chatStreaming}
              >
                Clear chat
              </button>
            )}
          </div>

          <div className="chat-suggestions">
            {SUGGESTED_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                className="chip-btn"
                onClick={() => void sendChatMessage(question)}
                disabled={!hasValidJob || chatStreaming}
              >
                {question}
              </button>
            ))}
          </div>

          <div className="chat-messages">
            {messages.length === 0 ? (
              <p className="chat-empty">
                {hasValidJob
                  ? "Ask a follow-up question below or pick a suggestion above to stream an answer."
                  : "Paste a job description above (at least 50 characters) to unlock follow-up chat."}
              </p>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`chat-bubble ${
                    msg.role === "user"
                      ? "chat-bubble--user"
                      : "chat-bubble--model"
                  }`}
                >
                  <div className="chat-role">
                    {msg.role === "user" ? "You" : "Assistant"}
                  </div>
                  <div>
                    {msg.text ||
                      (chatStreaming && idx === messages.length - 1
                        ? "Thinking..."
                        : "")}
                  </div>
                </div>
              ))
            )}
          </div>

          {chatError && (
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
              <span>{chatError}</span>
            </div>
          )}

          <form className="chat-form" onSubmit={handleChatSubmit}>
            <label htmlFor="chat-input" className="field-label" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              Ask a follow-up question
            </label>
            <input
              id="chat-input"
              type="text"
              className="chat-input"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                hasValidJob
                  ? "Ask about gaps, interview prep, or CV tailoring..."
                  : "Paste a job description above first..."
              }
              disabled={!hasValidJob || chatStreaming}
            />

            {chatStreaming ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleStopStreaming}
              >
                Stop
              </button>
            ) : (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!hasValidJob || chatInput.trim().length === 0}
              >
                Send
              </button>
            )}
          </form>
        </section>
      </main>
    </>
  );
}
