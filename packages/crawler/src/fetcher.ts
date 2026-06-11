import { load } from 'cheerio';
import {
  type CrawledHeading,
  type CrawledImage,
  type CrawledLink,
  type CrawledPage,
  DEFAULT_USER_AGENT,
} from '@geo/shared';

interface FetchOptions {
  userAgent?: string;
  timeoutMs?: number;
}

export async function fetchAndParse(url: string, opts: FetchOptions = {}): Promise<CrawledPage> {
  const userAgent = opts.userAgent ?? DEFAULT_USER_AGENT;
  const timeoutMs = opts.timeoutMs ?? 20_000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': userAgent, Accept: 'text/html,application/xhtml+xml' },
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  const html = await response.text();
  const durationMs = Date.now() - t0;
  const headers: Record<string, string> = {};
  response.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v;
  });

  return parseHtml({
    url,
    finalUrl: response.url || url,
    statusCode: response.status,
    fetchedAt: new Date().toISOString(),
    durationMs,
    contentType: response.headers.get('content-type'),
    html,
    headers,
  });
}

interface ParseInput {
  url: string;
  finalUrl: string;
  statusCode: number;
  fetchedAt: string;
  durationMs: number;
  contentType: string | null;
  html: string;
  headers: Record<string, string>;
}

export function parseHtml(input: ParseInput): CrawledPage {
  const $ = load(input.html);

  const title = $('head > title').first().text().trim() || null;
  const description = $('meta[name="description"]').attr('content')?.trim() || null;
  const canonical = $('link[rel="canonical"]').attr('href') || null;
  const language = $('html').attr('lang') || null;

  // Author / dates: meta tags + schema fallback later
  const author =
    $('meta[name="author"]').attr('content') ||
    $('meta[property="article:author"]').attr('content') ||
    $('[itemprop="author"]').first().text().trim() ||
    null;

  const publishedDate =
    $('meta[property="article:published_time"]').attr('content') ||
    $('meta[name="pubdate"]').attr('content') ||
    $('time[itemprop="datePublished"]').attr('datetime') ||
    null;

  const modifiedDate =
    $('meta[property="article:modified_time"]').attr('content') ||
    $('meta[name="last-modified"]').attr('content') ||
    $('time[itemprop="dateModified"]').attr('datetime') ||
    input.headers['last-modified'] ||
    null;

  // Headings
  const headings: CrawledHeading[] = [];
  $('h1, h2, h3, h4, h5, h6').each((_, el) => {
    const tag = el.tagName.toLowerCase();
    const level = Number.parseInt(tag.slice(1), 10) as 1 | 2 | 3 | 4 | 5 | 6;
    const text = $(el).text().trim();
    if (text) headings.push({ level, text });
  });

  // Images
  const images: CrawledImage[] = [];
  $('img').each((_, el) => {
    const $el = $(el);
    images.push({
      src: $el.attr('src') ?? $el.attr('data-src') ?? '',
      alt: $el.attr('alt') ?? null,
      width: numAttr($el.attr('width')),
      height: numAttr($el.attr('height')),
    });
  });

  // Links
  const base = safeUrl(input.finalUrl);
  const links: CrawledLink[] = [];
  $('a[href]').each((_, el) => {
    const $el = $(el);
    const href = $el.attr('href') ?? '';
    const absolute = base ? safeResolve(base, href) : href;
    const isExternal = base && absolute ? isExternalUrl(base, absolute) : false;
    links.push({
      href: absolute,
      text: $el.text().trim().slice(0, 200),
      rel: $el.attr('rel') ?? null,
      external: isExternal,
    });
  });

  // JSON-LD
  const jsonLd: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) jsonLd.push(...parsed);
      else jsonLd.push(parsed);
    } catch {
      // ignore malformed JSON-LD; the schema check will report it
    }
  });

  // Microdata (very light extraction — itemtype only)
  const microdata: unknown[] = [];
  $('[itemscope][itemtype]').each((_, el) => {
    const $el = $(el);
    microdata.push({
      itemtype: $el.attr('itemtype'),
      itemprops: $el.find('[itemprop]').length,
    });
  });

  // Open Graph + Twitter Card
  const openGraph: Record<string, string> = {};
  $('meta[property^="og:"]').each((_, el) => {
    const $el = $(el);
    const key = $el.attr('property');
    const value = $el.attr('content');
    if (key && value) openGraph[key] = value;
  });
  const twitterCard: Record<string, string> = {};
  $('meta[name^="twitter:"]').each((_, el) => {
    const $el = $(el);
    const key = $el.attr('name');
    const value = $el.attr('content');
    if (key && value) twitterCard[key] = value;
  });

  // Text content (clone, strip non-content nodes)
  const bodyClone = $('body').clone();
  bodyClone.find('script, style, noscript, nav, footer, aside, iframe').remove();
  const textContent = bodyClone.text().replace(/\s+/g, ' ').trim();
  const wordCount = textContent ? textContent.split(/\s+/).length : 0;
  const readingTimeMin = Math.max(1, Math.round(wordCount / 220));

  return {
    url: input.url,
    finalUrl: input.finalUrl,
    statusCode: input.statusCode,
    fetchedAt: input.fetchedAt,
    durationMs: input.durationMs,
    contentType: input.contentType,
    html: input.html,
    title,
    description,
    canonical,
    language,
    author,
    publishedDate,
    modifiedDate,
    textContent,
    wordCount,
    readingTimeMin,
    headings,
    images,
    links,
    jsonLd,
    microdata,
    openGraph,
    twitterCard,
    headers: input.headers,
  };
}

function numAttr(v: string | undefined): number | null {
  if (!v) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function safeUrl(u: string): URL | null {
  try {
    return new URL(u);
  } catch {
    return null;
  }
}

function safeResolve(base: URL, href: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

function isExternalUrl(base: URL, absolute: string): boolean {
  try {
    const u = new URL(absolute);
    return u.hostname !== base.hostname;
  } catch {
    return false;
  }
}
