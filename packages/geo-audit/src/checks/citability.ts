import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

/**
 * Citabilidad: cuán probable es que un LLM use el contenido como fuente.
 *
 * Buenas señales:
 *  - enlaces externos a fuentes reconocibles (gob, edu, papers, datasets)
 *  - números, fechas, datos concretos (no humo)
 *  - citas/blockquotes
 *  - referencias bibliográficas
 */
export const citabilityCheck: GeoCheck = {
  id: 'citability',
  name: 'Citabilidad y fuentes',
  category: 'citability',
  weight: CATEGORY_WEIGHTS.citability,
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let totalScore = 0;
    let totalExternal = 0;
    let totalAuthority = 0;
    let totalQuotes = 0;
    let totalNumbers = 0;

    for (const page of crawl.pages) {
      let s = 0;
      const externalLinks = page.links.filter((l) => l.external);
      const authorityLinks = externalLinks.filter((l) => isAuthoritativeDomain(l.href));
      const quoteCount = (page.html.match(/<blockquote\b/gi) ?? []).length;
      const citeCount = (page.html.match(/<cite\b/gi) ?? []).length;
      const numbersInText = (page.textContent.match(/\b\d[\d.,]*\b/g) ?? []).length;

      totalExternal += externalLinks.length;
      totalAuthority += authorityLinks.length;
      totalQuotes += quoteCount + citeCount;
      totalNumbers += numbersInText;

      if (externalLinks.length >= 3) s += 20;
      else
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'citability',
          title: 'Pocas o ninguna fuente externa',
          description:
            'Enlaces salientes a fuentes verificables aumentan la probabilidad de ser citado por LLMs.',
          pageUrl: page.finalUrl,
        });

      if (authorityLinks.length >= 1) s += 20;
      if (authorityLinks.length >= 3) s += 10;
      if (quoteCount + citeCount >= 1) s += 15;
      if (numbersInText >= 5) s += 15;
      if (numbersInText >= 15) s += 10;
      if (page.textContent.length > 1500) s += 10;

      totalScore += clamp(s);
    }

    const n = Math.max(crawl.pages.length, 1);
    const score = Math.round(totalScore / n);

    metrics.avgExternalLinks = Math.round(totalExternal / n);
    metrics.avgAuthorityLinks = Math.round(totalAuthority / n);
    metrics.avgQuotes = Math.round(totalQuotes / n);
    metrics.avgNumbers = Math.round(totalNumbers / n);

    return {
      id: 'citability',
      name: 'Citabilidad y fuentes',
      category: 'citability',
      score,
      weight: CATEGORY_WEIGHTS.citability,
      passed: score >= 70,
      findings,
      metrics,
    };
  },
};

const AUTHORITY_TLDS = ['.gov', '.edu', '.gob', '.int', '.ac.', '.org'];
const AUTHORITY_HOSTS = [
  'wikipedia.org',
  'wikidata.org',
  'arxiv.org',
  'nature.com',
  'sciencedirect.com',
  'who.int',
  'un.org',
  'nih.gov',
  'cdc.gov',
  'imf.org',
  'worldbank.org',
  'oecd.org',
  'github.com',
  'mdn.io',
  'developer.mozilla.org',
];
function isAuthoritativeDomain(href: string): boolean {
  try {
    const u = new URL(href);
    const host = u.hostname.toLowerCase();
    if (AUTHORITY_HOSTS.some((h) => host.endsWith(h))) return true;
    return AUTHORITY_TLDS.some((t) => host.includes(t));
  } catch {
    return false;
  }
}
