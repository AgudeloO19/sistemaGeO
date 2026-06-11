import type { CheckCategory, Severity } from './types.js';

// Bots de motores generativos relevantes para GEO.
// Fuente: documentación pública de cada proveedor a la fecha del repo.
export const AI_BOTS = [
  'GPTBot', // OpenAI training crawler
  'ChatGPT-User', // OpenAI on-demand fetch (ChatGPT browsing)
  'OAI-SearchBot', // OpenAI search index
  'ClaudeBot', // Anthropic training
  'Claude-Web', // Anthropic on-demand (citations in Claude)
  'anthropic-ai', // legacy
  'Google-Extended', // Gemini training opt-out token
  'GoogleOther', // experimental Google crawlers
  'PerplexityBot', // Perplexity index
  'Perplexity-User', // Perplexity on-demand fetch
  'YouBot', // You.com
  'CCBot', // Common Crawl (alimenta múltiples LLMs)
  'Applebot-Extended', // Apple Intelligence opt-out
  'Bytespider', // ByteDance/Doubao
  'Amazonbot', // Alexa/AI
  'Meta-ExternalAgent', // Meta AI
  'Diffbot', // usado por motores
  'cohere-ai',
  'mistral-ai',
] as const;

export type AiBot = (typeof AI_BOTS)[number];

// Pesos por categoría para el score global. Suman 100.
export const CATEGORY_WEIGHTS: Record<CheckCategory, number> = {
  schema: 14,
  'answer-readiness': 13,
  eeat: 12,
  'content-structure': 10,
  'semantic-html': 8,
  citability: 9,
  'entity-clarity': 8,
  'llms-txt': 6,
  'ai-crawlers': 7,
  freshness: 6,
  multimodal: 4,
  technical: 3,
};

export const SEVERITY_RANK: Record<Severity, number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

export const GRADE_THRESHOLDS: { grade: 'A' | 'B' | 'C' | 'D' | 'F'; min: number }[] = [
  { grade: 'A', min: 90 },
  { grade: 'B', min: 75 },
  { grade: 'C', min: 60 },
  { grade: 'D', min: 45 },
  { grade: 'F', min: 0 },
];

export const DEFAULT_USER_AGENT =
  'sistemaGeO/0.1 (+https://github.com/agudeloo19/sistemageo)';
