"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BrandLogo from "./BrandLogo";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const FOOTER_COLUMNS = [
  {
    heading: "Studio",
    links: [
      { label: "Launch Studio", href: "/app" },
      { label: "Live Audit Demo", href: "/#interactive-demo" },
      { label: "Attack Taxonomy", href: "/#taxonomy" },
      { label: "Benchmarks", href: "/#benchmarks" },
    ],
  },
  {
    heading: "Research",
    links: [
      { label: "Empirical Methodology", href: "/#research-bento" },
      { label: "Safety Architecture", href: "/#safety" },
      { label: "Technical Report (PDF)", href: "/ContextWindow_TechnicalReport.pdf", external: true },
      { label: "Evaluator Reviews", href: "/#testimonials" },
    ],
  },
  {
    heading: "Architecture",
    links: [
      { label: "Groq LPU Inference", href: "/#research-bento" },
      { label: "Canary Verification", href: "/#safety" },
      { label: "Held-Out Generalization", href: "/#benchmarks" },
      { label: "System Overview", href: "/#studio-overview" },
    ],
  },
];

export default function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const footerRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      // 1. Subtle parallax rise on the cobalt-blue citadel etching
      gsap.fromTo(
        ".footer-citadel-img",
        { scale: 1.02 },
        {
          scale: 1,
          ease: "none",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top bottom",
            end: "bottom bottom",
            scrub: 1.1,
          },
        }
      );

      // 2. Staggered reveal for editorial columns & brand block
      gsap.fromTo(
        ".footer-col-reveal",
        { autoAlpha: 0, y: 22 },
        {
          autoAlpha: 1,
          y: 0,
          stagger: 0.09,
          duration: 0.75,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 85%",
            once: true,
          },
        }
      );
    },
    { scope: footerRef }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
    }
  };

  return (
    <footer
      ref={footerRef}
      style={{
        position: "relative",
        width: "100%",
        overflow: "hidden",
        backgroundColor: "#fdfcfc",
      }}
    >
      {/* ==================== OVERLAY EDITORIAL NAVIGATION IN THE SKY LAYER ==================== */}
      <div className="footer-overlay-content">
        <div className="page-container">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
              gap: "clamp(20px, 3vw, 40px)",
              alignItems: "start",
            }}
          >
            {/* Left: Brand Identity, Tagline & Compact Dispatch */}
            <div className="footer-col-reveal" style={{ maxWidth: "350px" }}>
              <Link
                href="/"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "10px",
                  textDecoration: "none",
                  marginBottom: "10px",
                }}
              >
                <BrandLogo size={24} variant="cobalt" />
                <span
                  className="font-display"
                  style={{
                    fontWeight: 600,
                    fontSize: "19px",
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    color: "#1b489e",
                  }}
                >
                  Guardrail Labs
                </span>
              </Link>

              <p
                className="font-display"
                style={{
                  fontSize: "14px",
                  lineHeight: "1.5",
                  color: "#5f5b53",
                  marginBottom: "14px",
                }}
              >
                An independent prompt-security lab focused on verifiable AI boundaries, canary detection, and empirical defense.
              </p>

              {/* Compact Cream-Paper Dispatch Form */}
              <form
                onSubmit={handleSubmit}
                style={{
                  display: "flex",
                  alignItems: "center",
                  backgroundColor: "rgba(255, 255, 255, 0.85)",
                  border: "1px solid rgba(27, 72, 158, 0.22)",
                  borderRadius: "9999px",
                  padding: "3px 4px 3px 14px",
                  boxShadow: "0 6px 20px rgba(27, 72, 158, 0.06)",
                  maxWidth: "320px",
                  marginBottom: "12px",
                }}
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  style={{
                    flex: 1,
                    border: "none",
                    outline: "none",
                    backgroundColor: "transparent",
                    fontSize: "12.5px",
                    color: "#1b273d",
                    fontFamily: "var(--font-sans)",
                    padding: "5px 0",
                    minWidth: 0,
                  }}
                />
                <button
                  type="submit"
                  style={{
                    backgroundColor: "#1b489e",
                    color: "#faf7f0",
                    border: "none",
                    borderRadius: "9999px",
                    padding: "7px 16px",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    letterSpacing: "0.02em",
                    transition: "background-color 0.15s ease",
                  }}
                >
                  {subscribed ? "Subscribed" : "Dispatch"}
                </button>
              </form>

              <p
                className="font-display"
                style={{
                  fontSize: "12px",
                  color: "#1b489e",
                  letterSpacing: "0.01em",
                  margin: 0,
                }}
              >
                Guardrail Labs &copy; 2026 &mdash; SCSE4041 Problem Pool C23 &middot; Team Context Window
              </p>
            </div>

            {/* Right: 3 Clean Editorial Columns */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(105px, 1fr))",
                gap: "clamp(16px, 3vw, 40px)",
              }}
            >
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.heading} className="footer-col-reveal">
                  <h3
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.09em",
                      color: "#1b489e",
                      marginBottom: "10px",
                      fontFamily: "var(--font-sans)",
                    }}
                  >
                    {col.heading}
                  </h3>
                  <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "7px" }}>
                    {col.links.map((item) => (
                      <li key={item.label}>
                        {item.external ? (
                          <a
                            href={item.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="footer-etching-link font-display"
                          >
                            {item.label}
                          </a>
                        ) : (
                          <Link href={item.href} className="footer-etching-link font-display">
                            {item.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ==================== ULTRA-WIDE COBALT-BLUE COASTAL HARBOR ETCHING ==================== */}
      <div className="footer-etching-stage">
        <img
          className="footer-citadel-img"
          src="/images/footer-harbor-etching.jpg"
          alt="Cobalt-blue copperplate etching of a coastal harbor, stone breakwater, arched bridge, and sailboat"
        />
      </div>
    </footer>
  );
}
