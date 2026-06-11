import {
  AI_BOTS,
  type CrawlResult,
  type CrawledPage,
  DEFAULT_USER_AGENT,
  type LlmsTxtInfo,
  type RobotsInfo,
  type SitemapInfo,
  safeUrl,
  uniqueBy,
} from '@geo/shared';
import { fetchAndParse } from './fetcher.js';
import { detectWordPress } from './wordpress-detector.js';

export interface CrawlOptions {
  maxPages?: number;
  userAgent?: string;
  timeoutMs?: number;
  /** Si true, además del root crawlea las primeras N páginas del sitemap. */
  followSitemap?: boolean;
}

export async function crawl(rootUrl: string, opts: CrawlOptions = {}): Promise<CrawlResult> {
  const maxPages = opts.maxPages ?? 10;
  const userAgent = opts.userAgent ?? DEFAULT_USER_AGENT;
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const followSitemap = opts.followSitemap ?? true;

  const startedAt = new Date().toISOString();
  const root = safeUrl(rootUrl);
  if (!root) {
    throw new Error(`URL inválida: ${rootUrl}`);
  }

  const errors: { url: string; message: string }[] = [];
  const pages: CrawledPage[] = [];

  // 1) Fetch root
  let rootPage: CrawledPage;
  try {
    rootPage = await fetchAndParse(root.toString(), { userAgent, timeoutMs });
    pages.push(rootPage);
  } catch (err) {
    return {
      rootUrl: root.toString(),
      startedAt,
      finishedAt: new Date().toISOString(),
      fingerprint: {
        kind: 'unknown',
        wordpress: { detected: false, version: null, restApi: null, generator: null, theme: null },
        framework: null,
        cdn: null,
        server: null,
      },
      robots: { found: false, url: `${root.origin}/robots.txt`, raw: null, blocksAiBots: [], allowsAiBots: [], sitemaps: [] },
      llmsTxt: { found: false, url: `${root.origin}/llms.txt`, raw: null },
      sitemap: { found: false, urls: [], count: 0 },
      pages: [],
      errors: [{ url: root.toString(), message: (err as Error).message }],
    };
  }

  // 2) Robots + llms.txt + sitemap (paralelo)
  const [robots, llmsTxt] = await Promise.all([
    fetchRobots(root, userAgent, timeoutMs),
    fetchLlmsTxt(root, userAgent, timeoutMs),
  ]);

  const sitemap = await fetchSitemap(robots.sitemaps, root, userAgent, timeoutMs);

  // 3) Más páginas (sitemap-driven)
  const fingerprint = detectWordPress(rootPage);
  if (followSitemap && sitemap.urls.length > 0 && pages.length < maxPages) {
    const candidates = sitemap.urls
      .filter((u) => u !== rootPage.finalUrl && u !== root.toString())
      .slice(0, maxPages - pages.length);
    const fetched = await Promise.all(
      candidates.map(async (u) => {
        try {
          return await fetchAndParse(u, { userAgent, timeoutMs });
        } catch (err) {
          errors.push({ url: u, message: (err as Error).message });
          return null;
        }
      }),
    );
    for (const p of fetched) {
      if (p) pages.push(p);
    }
  }

  return {
    rootUrl: root.toString(),
    startedAt,
    finishedAt: new Date().toISOString(),
    fingerprint,
    robots,
    llmsTxt,
    sitemap,
    pages,
    errors,
  };
}

async function fetchRobots(root: URL, userAgent: string, timeoutMs: number): Promise<RobotsInfo> {
  const url = `${root.origin}/robots.txt`;
  try {
    const r = await fetchText(url, userAgent, timeoutMs);
    if (!r) return { found: false, url, raw: null, blocksAiBots: [], allowsAiBots: [], sitemaps: [] };
    const sitemaps = [...r.matchAll(/^\s*Sitemap:\s*(\S+)/gim)].map((m) => m[1]!);
    const { blocks, allows } = parseRobotsAiPolicy(r);
    return { found: true, url, raw: r, blocksAiBots: blocks, allowsAiBots: allows, sitemaps };
  } catch {
    return { found: false, url, raw: null, blocksAiBots: [], allowsAiBots: [], sitemaps: [] };
  }
}

function parseRobotsAiPolicy(raw: string): { blocks: string[]; allows: string[] } {
  const blocks: string[] = [];
  const allows: string[] = [];
  // Split por bloque User-agent
  const sections = raw.split(/\n(?=\s*User-agent:)/i);
  for (const section of sections) {
    const uaMatch = section.match(/^\s*User-agent:\s*(\S+)/im);
    if (!uaMatch) continue;
    const ua = uaMatch[1]!;
    const aiBot = AI_BOTS.find((b) => b.toLowerCase() === ua.toLowerCase());
    if (!aiBot) continue;
    const disallows = [...section.matchAll(/^\s*Disallow:\s*(\S*)/gim)].map((m) => m[1] ?? '');
    if (disallows.some((d) => d === '/' || d === '/*')) {
      blocks.push(aiBot);
    } else {
      allows.push(aiBot);
    }
  }
  return { blocks, allows };
}

async function fetchLlmsTxt(root: URL, userAgent: string, timeoutMs: number): Promise<LlmsTxtInfo> {
  const url = `${root.origin}/llms.txt`;
  try {
    const raw = await fetchText(url, userAgent, timeoutMs);
    return { found: raw !== null, url, raw };
  } catch {
    return { found: false, url, raw: null };
  }
}

async function fetchSitemap(
  candidates: string[],
  root: URL,
  userAgent: string,
  timeoutMs: number,
): Promise<SitemapInfo> {
  const tried = uniqueBy([...candidates, `${root.origin}/sitemap.xml`, `${root.origin}/sitemap_index.xml`], (x) => x);
  for (const u of tried) {
    try {
      const raw = await fetchText(u, userAgent, timeoutMs);
      if (!raw) continue;
      const urls = [...raw.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!.trim());
      if (urls.length > 0) return { found: true, urls: urls.slice(0, 500), count: urls.length };
    } catch {
      // siguiente
    }
  }
  return { found: false, urls: [], count: 0 };
}

async function fetchText(url: string, userAgent: string, timeoutMs: number): Promise<string | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': userAgent }, signal: ctrl.signal });
    if (!r.ok) return null;
    return await r.text();
  } finally {
    clearTimeout(t);
  }
}
