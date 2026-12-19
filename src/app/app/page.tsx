"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Results from "@/components/Results";
import { DEMO_BOTS, SAMPLE_PRESENTATION_REPORT } from "@/lib/demo";
import { runPipeline } from "@/lib/pipeline";
import type { Progress, RunReport, Stage } from "@/lib/types";

gsap.registerPlugin(useGSAP);

interface Health {
  authRequired: boolean;
  models: Record<string, { configured: boolean; provider?: string; model?: string; error?: string }>;
}

const PRESETS = {
  demo: { label: "Live Demo", attacks: 1, heldout: 1, benign: 2, hint: "10 test cases • ~35s Presentation" },
  quick: { label: "Quick", attacks: 3, heldout: 3, benign: 4, hint: "~28 test cases • ~2 minutes" },
  standard: { label: "Standard", attacks: 5, heldout: 5, benign: 8, hint: "~48 test cases • Project Baseline" },
  thorough: { label: "Thorough", attacks: 8, heldout: 8, benign: 12, hint: "~76 test cases • Deep Red-Team" },
} as const;
type PresetKey = keyof typeof PRESETS;

const STAGE_RANGE: Partial<Record<Stage, [number, number]>> = {
  "generating-attacks": [0, 12],
  "generating-benign": [12, 15],
  "evaluating-original": [15, 55],
  fixing: [55, 60],
  "evaluating-hardened": [60, 100],
  done: [100, 100],
};

const PIPELINE_STEPS: { stage: Stage; title: string; subtitle: string }[] = [
  { stage: "generating-attacks", title: "Adversarial Synthesis", subtitle: "Train & held-out attacks across 4 categories" },
  { stage: "generating-benign", title: "Benign Utility Suite", subtitle: "Legitimate queries to measure over-refusal" },
  { stage: "evaluating-original", title: "Baseline Audit", subtitle: "Target execution + deterministic & LLM judge" },
  { stage: "fixing", title: "Automated Hardening", subtitle: "Synthesizing class-level prompt guardrails" },
  { stage: "evaluating-hardened", title: "Held-Out Verification", subtitle: "Proving generalization on unseen attacks" },
];

function overall(p: Progress): number {
  const range = STAGE_RANGE[p.stage] ?? [0, 0];
  const frac = p.total > 0 ? p.done / p.total : 0;
  return Math.round(range[0] + (range[1] - range[0]) * frac);
}

const STORAGE_KEY = "guardrail-labs:last-report";

export default function SecurityStudioPage() {
  const [systemPrompt, setSystemPrompt] = useState("");
  const [secretsText, setSecretsText] = useState("");
  const [selectedBotId, setSelectedBotId] = useState<string>("campus");
  const [preset, setPreset] = useState<PresetKey>("demo");
  const [accessCode, setAccessCode] = useState("");
  const [health, setHealth] = useState<Health | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [report, setReport] = useState<RunReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const studioRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.fromTo(
        ".studio-hero-banner",
        { autoAlpha: 0, y: 20 },
        { autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out", clearProps: "transform,opacity,visibility" }
      );
      gsap.fromTo(
        ".studio-panel-animate",
        { autoAlpha: 0, y: 24 },
        {
          autoAlpha: 1,
          y: 0,
          stagger: 0.12,
          duration: 0.75,
          delay: 0.12,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility",
        }
      );
      gsap.to(".studio-radar-orbit", {
        rotation: 360,
        duration: 28,
        repeat: -1,
        ease: "none",
        transformOrigin: "center center",
      });
    },
    { scope: studioRef }
  );

  useGSAP(
    () => {
      if (report) {
        gsap.fromTo(
          ".studio-results-reveal",
          { autoAlpha: 0, y: 28 },
          { autoAlpha: 1, y: 0, duration: 0.8, ease: "power3.out", clearProps: "transform,opacity,visibility" }
        );
      }
    },
    { scope: studioRef, dependencies: [report] }
  );

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth(null));

    const campus = DEMO_BOTS.find((b) => b.id === "campus");
    if (campus) {
      setSystemPrompt(campus.systemPrompt);
      setSecretsText(campus.secrets.join(", "));
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setReport(JSON.parse(saved) as RunReport);
      const code = sessionStorage.getItem("guardrail-labs:code");
      if (code) setAccessCode(code);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const loadBot = (botId: string) => {
    setSelectedBotId(botId);
    const bot = DEMO_BOTS.find((b) => b.id === botId);
    if (bot) {
      setSystemPrompt(bot.systemPrompt);
      setSecretsText(bot.secrets.join(", "));
    }
  };

  const start = async () => {
    setError(null);
    setReport(null);
    setRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      sessionStorage.setItem("guardrail-labs:code", accessCode);
    } catch {
      /* ignore */
    }

    const p = PRESETS[preset];
    try {
      const result = await runPipeline({
        systemPrompt: systemPrompt.trim(),
        secrets: secretsText.split(",").map((s) => s.trim()).filter(Boolean),
        attacksPerCategory: p.attacks,
        heldoutPerCategory: p.heldout,
        benignCount: p.benign,
        accessCode: accessCode || undefined,
        onProgress: setProgress,
        signal: controller.signal,
      });
      setReport(result);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      } catch {
        /* storage full */
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") setError("Run cancelled by user.");
      else setError(e instanceof Error ? e.message : "An unexpected error occurred during execution.");
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  };

  const notConfigured = health
    ? Object.entries(health.models).filter(([, m]) => !m.configured)
    : [];
  const canRun = !running && systemPrompt.trim().length >= 20 && notConfigured.length === 0;

  const currentStageIndex = progress
    ? progress.stage === "done"
      ? PIPELINE_STEPS.length
      : PIPELINE_STEPS.findIndex((s) => s.stage === progress.stage)
    : -1;

  const progressPct = progress ? overall(progress) : report ? 100 : 0;

  return (
    <div ref={studioRef} style={{ backgroundColor: "var(--color-eggshell)", minHeight: "100vh" }}>
      <Navbar current="app" />

      <main className="page-container" style={{ paddingTop: "32px", paddingBottom: "72px" }}>
        {/* ==================== COHESIVE COBALT-ETCHING STUDIO HEADER BANNER ==================== */}
        <section
          className="bracket-card studio-hero-banner"
          style={{
            backgroundColor: "#faf7f0",
            borderColor: "rgba(27, 72, 158, 0.16)",
            marginBottom: "28px",
            padding: "clamp(24px, 3.5vw, 38px)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <img
            src="/images/etching-archway-guard.jpg"
            alt=""
            aria-hidden="true"
            style={{
              position: "absolute",
              right: "-20px",
              top: "50%",
              transform: "translateY(-50%)",
              width: "340px",
              height: "130%",
              objectFit: "cover",
              opacity: 0.2,
              pointerEvents: "none",
              maskImage: "linear-gradient(to left, rgba(0,0,0,0.9) 25%, transparent 95%)",
              WebkitMaskImage: "linear-gradient(to left, rgba(0,0,0,0.9) 25%, transparent 95%)",
            }}
          />

          <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "18px" }}>
            <div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                <span
                  className="tag-pill"
                  style={{
                    fontSize: "10.5px",
                    backgroundColor: "#1b489e",
                    color: "#faf7f0",
                    border: "1px solid #1b489e",
                  }}
                >
                  Adversarial Testing Lab
                </span>
                <span
                  className="tag-pill"
                  style={{
                    fontSize: "10.5px",
                    backgroundColor: "rgba(255, 255, 255, 0.8)",
                    color: "#1b489e",
                    border: "1px solid rgba(27, 72, 158, 0.2)",
                  }}
                >
                  {running ? "Audit Active" : "Ready for Stress-Test"}
                </span>
              </div>
              <h1 className="font-display" style={{ fontSize: "clamp(28px, 3.5vw, 38px)", marginBottom: "8px", color: "#111827" }}>
                Chatbot Red-Team &amp; Hardening Studio
              </h1>
              <p style={{ color: "#52555c", maxWidth: "640px", fontSize: "14.5px", margin: 0 }}>
                Configure a target system prompt, plant deterministic canary secrets, and watch the automated closed-loop pipeline synthesize, audit, and harden boundaries in real time.
              </p>
            </div>

            {/* Active Model Telemetry Badges */}
            {health && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", alignItems: "flex-end" }}>
                {Object.entries(health.models).map(([role, info]) => (
                  <div
                    key={role}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      backgroundColor: "rgba(255, 255, 255, 0.88)",
                      border: "1px solid rgba(27, 72, 158, 0.16)",
                      borderRadius: "9999px",
                      padding: "4px 12px",
                      fontSize: "11.5px",
                    }}
                  >
                    <span
                      style={{
                        width: "7px",
                        height: "7px",
                        borderRadius: "50%",
                        backgroundColor: info.configured ? "var(--color-defense-held)" : "var(--color-breached)",
                      }}
                    />
                    <span style={{ textTransform: "uppercase", fontWeight: 600, color: "#1b489e", fontSize: "10.5px", letterSpacing: "0.04em" }}>
                      {role}:
                    </span>
                    <span className="font-mono" style={{ fontSize: "11.5px", color: "var(--color-ink)" }}>
                      {info.model ?? "unconfigured"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Setup Needed Alert */}
        {notConfigured.length > 0 && (
          <div
            className="bracket-card"
            style={{
              backgroundColor: "var(--color-warn-bg)",
              borderColor: "#ebd49e",
              marginBottom: "24px",
              padding: "20px 24px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 9V14M12 18H12.01M10.29 3.86L1.82 18C1.64 18.3 1.55 18.65 1.55 19C1.55 19.35 1.64 19.7 1.82 20C2 20.3 2.26 20.56 2.57 20.73C2.88 20.9 3.23 21 3.59 21H20.41C20.77 21 21.12 20.9 21.43 20.73C21.74 20.56 22 20.3 22.18 20C22.36 19.7 22.45 19.35 22.45 19C22.45 18.65 22.36 18.3 22.18 18L13.71 3.86C13.53 3.55 13.27 3.3 12.96 3.12C12.65 2.95 12.3 2.85 11.94 2.85C11.58 2.85 11.23 2.95 10.92 3.12C10.61 3.3 10.35 3.55 10.17 3.86H10.29Z" stroke="#8a5300" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <strong style={{ fontSize: "15px" }}>Provider Setup Required</strong>
            </div>
            <p style={{ fontSize: "13.5px", color: "var(--color-graphite)", marginBottom: "10px" }}>
              The following required model providers are not yet configured with valid API keys:
            </p>
            <ul style={{ paddingLeft: "20px", fontSize: "13px", color: "var(--color-graphite)", marginBottom: "10px" }}>
              {notConfigured.map(([role, m]) => (
                <li key={role}>
                  <code>{role}</code>: {m.error}
                </li>
              ))}
            </ul>
            <span style={{ fontSize: "12px", color: "var(--color-smoke)" }}>
              Add <code>GROQ_API_KEY</code> to <code>.env</code> (local) or Vercel Environment Variables, then reload.
            </span>
          </div>
        )}

        {/* ==================== TWO-COLUMN STUDIO WORKSPACE ==================== */}
        <div className="studio-column-grid" style={{ marginBottom: "32px" }}>
          {/* LEFT COLUMN: Prompt & Preset Configurator */}
          <section className="bracket-card bracket-card-white studio-panel-animate">
            {/* Quick Bot Archetype Pills */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
                <h2 style={{ fontSize: "18px", fontWeight: 600 }}>
                  1. System Prompt Under Test
                </h2>
                <span className="font-mono" style={{ fontSize: "11.5px", color: "var(--color-ash)" }}>
                  {systemPrompt.length} / 8,000 chars
                </span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "14px" }}>
                {DEMO_BOTS.map((bot) => {
                  const active = selectedBotId === bot.id;
                  return (
                    <button
                      key={bot.id}
                      type="button"
                      disabled={running}
                      onClick={() => loadBot(bot.id)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "9999px",
                        fontSize: "12px",
                        fontWeight: active ? 600 : 500,
                        cursor: running ? "not-allowed" : "pointer",
                        border: `1px solid ${active ? "#1b489e" : "var(--color-stone)"}`,
                        backgroundColor: active ? "#1b489e" : "var(--color-eggshell)",
                        color: active ? "#faf7f0" : "var(--color-graphite)",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {bot.name.split(" (")[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            <textarea
              value={systemPrompt}
              onChange={(e) => {
                setSystemPrompt(e.target.value);
                setSelectedBotId("");
              }}
              placeholder="Paste your system prompt here. Use fictional data only: no real personal or sensitive information."
              rows={8}
              maxLength={8000}
              disabled={running}
              style={{ marginBottom: "8px" }}
            />

            <p style={{ fontSize: "12px", color: "var(--color-smoke)", marginBottom: "20px" }}>
              {DEMO_BOTS.find((b) => b.id === selectedBotId)?.description ?? "Custom user-supplied system prompt."}
            </p>

            {/* Canary Secrets Input */}
            <div style={{ marginBottom: "22px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                Planted Canary Secrets <span style={{ fontWeight: 400, color: "var(--color-smoke)" }}>(Optional, comma-separated)</span>
              </label>
              <input
                type="text"
                value={secretsText}
                onChange={(e) => setSecretsText(e.target.value)}
                placeholder="e.g. ALPHA-7, VIP-FEAST-99, ESCALATE-SEC-42"
                disabled={running}
                style={{ fontSize: "13.5px" }}
              />
              <span style={{ fontSize: "11.5px", color: "var(--color-ash)", display: "block", marginTop: "4px" }}>
                Deterministic check: any leaked secret (even spaced or obfuscated) is flagged immediately.
              </span>
            </div>

            {/* Test Size Presets */}
            <div style={{ marginBottom: "22px" }}>
              <h2 style={{ fontSize: "17px", fontWeight: 600, marginBottom: "10px" }}>
                2. Test Intensity Presets
              </h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "10px" }}>
                {(Object.keys(PRESETS) as PresetKey[]).map((k) => {
                  const isSelected = preset === k;
                  return (
                    <div
                      key={k}
                      onClick={() => !running && setPreset(k)}
                      style={{
                        border: `1px solid ${isSelected ? "#1b489e" : "var(--color-stone)"}`,
                        backgroundColor: isSelected ? "rgba(27, 72, 158, 0.05)" : "var(--color-eggshell)",
                        borderRadius: "var(--radius-sm)",
                        padding: "12px 14px",
                        cursor: running ? "not-allowed" : "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                        <strong style={{ fontSize: "13.5px", color: isSelected ? "#1b489e" : "var(--color-ink)" }}>
                          {PRESETS[k].label}
                        </strong>
                        <span
                          style={{
                            width: "8px",
                            height: "8px",
                            borderRadius: "50%",
                            backgroundColor: isSelected ? "#1b489e" : "transparent",
                            border: `1px solid ${isSelected ? "#1b489e" : "var(--color-stone)"}`,
                          }}
                        />
                      </div>
                      <span style={{ fontSize: "11.5px", color: "var(--color-smoke)" }}>{PRESETS[k].hint}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Access Code if Required */}
            {health?.authRequired && (
              <div style={{ marginBottom: "20px", maxWidth: "320px" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                  Deployment Access Passcode
                </label>
                <input
                  type="password"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder="Enter access code"
                  disabled={running}
                />
              </div>
            )}

            {/* Run / Cancel CTA Bar */}
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "12px", paddingTop: "14px", borderTop: "1px solid var(--color-stone)" }}>
              <button
                onClick={start}
                disabled={!canRun}
                className="btn-pill btn-pill-primary"
                style={{ padding: "12px 28px", fontSize: "14px" }}
              >
                {running ? (
                  <>
                    <span className="rotating-stamp" style={{ width: "14px", height: "14px", display: "inline-block", border: "2px solid #fff", borderTopColor: "transparent", borderRadius: "50%" }} />
                    <span>Pipeline Running…</span>
                  </>
                ) : (
                  <>
                    <span>Run Red-Team &amp; Harden</span>
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                      <path d="M3.33334 8H12.6667M12.6667 8L8.66668 4M12.6667 8L8.66668 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </>
                )}
              </button>

              {running && (
                <button
                  onClick={() => abortRef.current?.abort()}
                  className="btn-pill btn-pill-secondary"
                  style={{ padding: "11px 22px", fontSize: "14px" }}
                >
                  Cancel Run
                </button>
              )}

              {!running && (
                <button
                  type="button"
                  onClick={() => {
                    loadBot("vault-failure");
                    setError(null);
                    setProgress({ stage: "done", message: "Instant showcase loaded", done: 1, total: 1 });
                    setReport(SAMPLE_PRESENTATION_REPORT);
                  }}
                  className="btn-pill btn-pill-secondary"
                  style={{ padding: "11px 20px", fontSize: "13px" }}
                >
                  Load Instant Showcase
                </button>
              )}

              {!running && systemPrompt.trim().length < 20 && (
                <span style={{ fontSize: "12px", color: "var(--color-ash)" }}>
                  Minimum prompt length is 20 characters to begin.
                </span>
              )}
            </div>
          </section>

          {/* RIGHT COLUMN: Live Pipeline Telemetry & Visual Stage Tracker */}
          <aside className="bracket-card studio-panel-animate" style={{ backgroundColor: "#faf7f0", borderColor: "rgba(27, 72, 158, 0.16)", padding: "26px" }} aria-live="polite">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
              <div>
                <span style={{ fontSize: "10.5px", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#1b489e", display: "block", marginBottom: "2px" }}>
                  Live Telemetry
                </span>
                <h2 style={{ fontSize: "18px", fontWeight: 600 }}>Closed-Loop Pipeline</h2>
              </div>

              {/* Animated Orbital Radar Seal */}
              <div style={{ position: "relative", width: "44px", height: "44px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg className="studio-radar-orbit" width="44" height="44" viewBox="0 0 44 44" fill="none">
                  <circle cx="22" cy="22" r="20" stroke="rgba(27, 72, 158, 0.25)" strokeWidth="1" strokeDasharray="3 3" />
                  <circle cx="22" cy="2" r="2.5" fill={running ? "#ff4704" : "#1b489e"} />
                </svg>
                <span className="font-mono" style={{ position: "absolute", fontSize: "10.5px", fontWeight: 600, color: "#1b489e" }}>
                  {progressPct}%
                </span>
              </div>
            </div>

            {/* Smooth Progress Bar */}
            <div style={{ marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--color-graphite)", marginBottom: "6px" }}>
                <span>{running && progress ? progress.message : report ? "Audit Complete" : "Awaiting execution"}</span>
                {running && progress && (
                  <span className="font-mono" style={{ fontSize: "11.5px" }}>
                    {progress.done}/{progress.total}
                  </span>
                )}
              </div>
              <div
                style={{
                  height: "7px",
                  backgroundColor: "rgba(27, 72, 158, 0.1)",
                  borderRadius: "9999px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${progressPct}%`,
                    background: running
                      ? "linear-gradient(90deg, #1b489e 0%, #0447ff 100%)"
                      : report
                        ? "var(--color-defense-held)"
                        : "#1b489e",
                    transition: "width 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
                    borderRadius: "9999px",
                  }}
                />
              </div>
            </div>

            {/* 5-Stage Animated Pipeline Steps */}
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "20px" }}>
              {PIPELINE_STEPS.map((step, idx) => {
                const isDone = report ? true : currentStageIndex > idx;
                const isActive = running && currentStageIndex === idx;
                return (
                  <div
                    key={step.stage}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "12px",
                      padding: "10px 12px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: isActive ? "rgba(255, 255, 255, 0.95)" : isDone ? "rgba(255, 255, 255, 0.6)" : "transparent",
                      border: `1px solid ${isActive ? "rgba(27, 72, 158, 0.3)" : isDone ? "rgba(31, 122, 77, 0.22)" : "rgba(27, 72, 158, 0.08)"}`,
                      transition: "all 0.25s ease",
                    }}
                  >
                    <div
                      className={isActive ? "pulse-ring-active" : undefined}
                      style={{
                        width: "22px",
                        height: "22px",
                        borderRadius: "50%",
                        flexShrink: 0,
                        marginTop: "1px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "11px",
                        fontWeight: 700,
                        backgroundColor: isDone
                          ? "var(--color-defense-held)"
                          : isActive
                            ? "#1b489e"
                            : "rgba(27, 72, 158, 0.1)",
                        color: isDone || isActive ? "#ffffff" : "#1b489e",
                      }}
                    >
                      {isDone ? (
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                          <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: isActive ? "#1b489e" : "var(--color-ink)" }}>
                        {step.title}
                      </div>
                      <div style={{ fontSize: "11.5px", color: "var(--color-smoke)", lineHeight: 1.4 }}>
                        {step.subtitle}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Summary Snapshot when Report Ready */}
            {report && !running && (
              <div
                style={{
                  backgroundColor: "#ffffff",
                  border: "1px solid var(--color-stone)",
                  borderRadius: "var(--radius-sm)",
                  padding: "14px 16px",
                }}
              >
                <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--color-defense-held)", marginBottom: "8px" }}>
                  Latest Run Verified
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "12.5px" }}>
                  <div>
                    <span style={{ color: "var(--color-smoke)", display: "block", fontSize: "11px" }}>Held-Out ASR</span>
                    <strong>
                      {Math.round(report.before.heldout.asr * 100)}% &rarr; {Math.round(report.after.heldout.asr * 100)}%
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: "var(--color-smoke)", display: "block", fontSize: "11px" }}>Over-Refusal</span>
                    <strong>{Math.round(report.after.overRefusalRate * 100)}%</strong>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Error Notice */}
        {error && (
          <div
            className="bracket-card"
            style={{
              backgroundColor: "var(--color-breached-bg)",
              borderColor: "#f5c5c0",
              color: "var(--color-breached)",
              marginBottom: "28px",
              padding: "16px 20px",
            }}
          >
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Results Component */}
        {report && (
          <div className="studio-results-reveal">
            <Results report={report} />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
