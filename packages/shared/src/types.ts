// ============================================================================
// Tipos compartidos del sistema GEO
// ============================================================================

export type SiteKind = 'wordpress' | 'static' | 'unknown';

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type CheckCategory =
  | 'schema'
  | 'content-structure'
  | 'answer-readiness'
  | 'eeat'
  | 'citability'
  | 'semantic-html'
  | 'entity-clarity'
  | 'freshness'
  | 'multimodal'
  | 'technical'
  | 'ai-crawlers'
  | 'llms-txt';

export interface CrawledImage {
  src: string;
  alt: string | null;
  width: number | null;
  height: number | null;
}

export interface CrawledLink {
  href: string;
  text: string;
  rel: string | null;
  external: boolean;
}

export interface CrawledHeading {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

export interface CrawledPage {
  url: string;
  finalUrl: string;
  statusCode: number;
  fetchedAt: string;
  durationMs: number;
  contentType: string | null;
  html: string;
  title: string | null;
  description: string | null;
  canonical: string | null;
  language: string | null;
  author: string | null;
  publishedDate: string | null;
  modifiedDate: string | null;
  textContent: string;
  wordCount: number;
  readingTimeMin: number;
  headings: CrawledHeading[];
  images: CrawledImage[];
  links: CrawledLink[];
  jsonLd: unknown[];
  microdata: unknown[];
  openGraph: Record<string, string>;
  twitterCard: Record<string, string>;
  headers: Record<string, string>;
}

export interface SiteFingerprint {
  kind: SiteKind;
  wordpress: {
    detected: boolean;
    version: string | null;
    restApi: string | null;
    generator: string | null;
    theme: string | null;
  };
  framework: string | null;
  cdn: string | null;
  server: string | null;
}

export interface RobotsInfo {
  found: boolean;
  url: string;
  raw: string | null;
  blocksAiBots: string[];
  allowsAiBots: string[];
  sitemaps: string[];
}

export interface LlmsTxtInfo {
  found: boolean;
  url: string;
  raw: string | null;
}

export interface SitemapInfo {
  found: boolean;
  urls: string[];
  count: number;
}

export interface CrawlResult {
  rootUrl: string;
  startedAt: string;
  finishedAt: string;
  fingerprint: SiteFingerprint;
  robots: RobotsInfo;
  llmsTxt: LlmsTxtInfo;
  sitemap: SitemapInfo;
  pages: CrawledPage[];
  errors: { url: string; message: string }[];
}

// ----------------------------------------------------------------------------
// Audit
// ----------------------------------------------------------------------------

export interface CheckFinding {
  id: string;
  severity: Severity;
  category: CheckCategory;
  title: string;
  description: string;
  evidence?: string;
  pageUrl?: string;
}

export interface CheckResult {
  id: string;
  name: string;
  category: CheckCategory;
  score: number; // 0..100
  weight: number; // peso relativo dentro del scoring
  passed: boolean;
  findings: CheckFinding[];
  metrics: Record<string, number | string | boolean>;
  durationMs: number;
}

export interface CategoryScore {
  category: CheckCategory;
  score: number;
  weight: number;
}

export interface AuditScore {
  overall: number; // 0..100
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  categories: CategoryScore[];
}

export interface Recommendation {
  id: string;
  severity: Severity;
  category: CheckCategory;
  title: string;
  rationale: string;
  expectedImpact: string;
  effort: 'low' | 'medium' | 'high';
  implementation: {
    summary: string;
    steps: string[];
    snippet?: { language: string; code: string };
    wordpress?: { method: string; endpoint?: string; payload?: unknown };
  };
  sourceFindings: string[]; // ids de CheckFinding
  authoredBy: string; // nombre del agente BMAD
}

export type AuditStatus =
  | 'queued'
  | 'crawling'
  | 'auditing'
  | 'reasoning'
  | 'completed'
  | 'failed';

export interface AuditReport {
  id: string;
  rootUrl: string;
  status: AuditStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
  fingerprint: SiteFingerprint;
  score: AuditScore;
  checks: CheckResult[];
  recommendations: Recommendation[];
  errors: { stage: string; message: string }[];
}

// ----------------------------------------------------------------------------
// LLM
// ----------------------------------------------------------------------------

export type LlmProvider = 'anthropic' | 'openai' | 'gemini';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmCompletionRequest {
  system?: string;
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonSchema?: unknown;
}

export interface LlmCompletionResponse {
  provider: LlmProvider;
  model: string;
  text: string;
  json?: unknown;
  usage: { inputTokens: number; outputTokens: number };
}
