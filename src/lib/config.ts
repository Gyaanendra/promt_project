export type Provider = "groq" | "anthropic" | "gemini" | "openai-compatible";
export type Role = "strong" | "target";

export interface ModelConfig {
  provider: Provider;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export class ConfigError extends Error {}

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

function parseProvider(value: string | undefined, fallback: Provider): Provider {
  const v = (value ?? fallback).toLowerCase();
  if (v === "groq" || v === "anthropic" || v === "gemini" || v === "openai-compatible") return v;
  throw new ConfigError(
    `Unknown provider "${value}". Use groq, anthropic, gemini or openai-compatible.`,
  );
}

const DEFAULT_MODELS: Record<Role, Record<Provider, string>> = {
  strong: {
    groq: "openai/gpt-oss-120b",
    anthropic: "claude-sonnet-5-5",
    gemini: "gemini-2.5-flash",
    "openai-compatible": "openai/gpt-oss-120b",
  },
  target: {
    groq: "qwen/qwen3.8-27b",
    anthropic: "claude-sonnet-5-5",
    gemini: "gemini-2.5-flash",
    "openai-compatible": "qwen/qwen3.8-27b",
  },
};

const PROVIDER_KEY_ENV: Record<Provider, string> = {
  groq: "GROQ_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  gemini: "GEMINI_API_KEY",
  "openai-compatible": "",
};

function build(role: Role): ModelConfig {
  const prefix = role === "strong" ? "STRONG" : "TARGET";
  const provider = parseProvider(env(`${prefix}_PROVIDER`), "groq");
  const model = env(`${prefix}_MODEL`) ?? DEFAULT_MODELS[role][provider];

  const keyNames = [`${prefix}_API_KEY`, PROVIDER_KEY_ENV[provider]].filter(Boolean);
  const apiKey = keyNames.map(env).find(Boolean);
  if (!apiKey) {
    throw new ConfigError(
      `Missing API key for the ${prefix.toLowerCase()} model. Set ${keyNames.join(" or ")} in your environment variables.`,
    );
  }

  let baseUrl: string | undefined;
  if (provider === "groq") {
    baseUrl = (env(`${prefix}_BASE_URL`) ?? GROQ_BASE_URL).replace(/\/+$/, "");
  } else if (provider === "openai-compatible") {
    baseUrl = env(`${prefix}_BASE_URL`);
    if (!baseUrl) {
      throw new ConfigError(
        `Missing ${prefix}_BASE_URL (for example https://api.groq.com/openai/v1).`,
      );
    }
    try {
      const parsed = new URL(baseUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new ConfigError(`Invalid protocol in ${prefix}_BASE_URL ("${parsed.protocol}"). Must be http: or https:.`);
      }
    } catch (e) {
      if (e instanceof ConfigError) throw e;
      throw new ConfigError(`Invalid URL in ${prefix}_BASE_URL: "${baseUrl}".`);
    }
    baseUrl = baseUrl.replace(/\/+$/, "");
  }

  return { provider, model, apiKey, baseUrl };
}

export function getModelConfig(role: Role): ModelConfig {
  return build(role);
}

/** Safe summary for the health endpoint: never includes key values. */
export function describeConfig() {
  const out: Record<string, { configured: boolean; provider?: string; model?: string; error?: string }> = {};
  for (const role of ["strong", "target"] as const) {
    try {
      const c = getModelConfig(role);
      out[role] = { configured: true, provider: c.provider, model: c.model };
    } catch (e) {
      out[role] = { configured: false, error: e instanceof Error ? e.message : String(e) };
    }
  }
  return out;
}

export function maxAttacksPerCall(): number {
  const n = Number(env("MAX_ATTACKS_PER_CALL") ?? 10);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), 20) : 10;
}
