import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

/**
 * Indicadores técnicos que aceleran/permiten el crawl de motores generativos.
 *  - TTFB / tamaño HTML
 *  - HTTPS
 *  - hreflang / canonical / OG completos
 *  - Cache headers
 */
export const technicalCheck: GeoCheck = {
  id: 'technical',
  name: 'Salud técnica',
  category: 'technical',
  weight: CATEGORY_WEIGHTS.technical,
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let total = 0;
    let httpsPages = 0;
    let totalTtfb = 0;
    let totalSize = 0;
    let canonicalCovered = 0;

    for (const page of crawl.pages) {
      let s = 0;
      const url = new URL(page.finalUrl);
      if (url.protocol === 'https:') {
        httpsPages += 1;
        s += 25;
      } else {
        findings.push({
          id: uid('f'),
          severity: 'critical',
          category: 'technical',
          title: 'Página sin HTTPS',
          description: 'Los bots IA descartan o degradan contenido HTTP.',
          pageUrl: page.finalUrl,
        });
      }

      if (page.canonical) {
        canonicalCovered += 1;
        s += 15;
      } else {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'technical',
          title: 'Sin <link rel="canonical">',
          description: 'Canonical evita ambigüedad sobre la URL oficial.',
          pageUrl: page.finalUrl,
        });
      }

      if (Object.keys(page.openGraph).length >= 4) s += 15;
      if (Object.keys(page.twitterCard).length >= 2) s += 10;
      if (page.durationMs < 1000) s += 20;
      else if (page.durationMs < 2500) s += 10;
      else
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'technical',
          title: 'TTFB alto',
          description: `${page.durationMs} ms para servir la página. Optimiza cache/origen.`,
          pageUrl: page.finalUrl,
        });

      if (page.html.length < 250_000) s += 15;
      else
        findings.push({
          id: uid('f'),
          severity: 'low',
          category: 'technical',
          title: 'HTML muy pesado',
          description: `${Math.round(page.html.length / 1024)} KB de HTML. Considera SSR/prerender o limpiar markup.`,
          pageUrl: page.finalUrl,
        });

      totalTtfb += page.durationMs;
      totalSize += page.html.length;
      total += clamp(s);
    }

    const n = Math.max(crawl.pages.length, 1);
    metrics.httpsCoveragePct = Math.round((httpsPages / n) * 100);
    metrics.canonicalCoveragePct = Math.round((canonicalCovered / n) * 100);
    metrics.avgTtfbMs = Math.round(totalTtfb / n);
    metrics.avgHtmlKb = Math.round(totalSize / n / 1024);

    return {
      id: 'technical',
      name: 'Salud técnica',
      category: 'technical',
      score: Math.round(total / n),
      weight: CATEGORY_WEIGHTS.technical,
      passed: httpsPages === crawl.pages.length,
      findings,
      metrics,
    };
  },
};
