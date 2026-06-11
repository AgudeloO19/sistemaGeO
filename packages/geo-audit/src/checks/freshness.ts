import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

export const freshnessCheck: GeoCheck = {
  id: 'freshness',
  name: 'Frescura del contenido',
  category: 'freshness',
  weight: CATEGORY_WEIGHTS.freshness,
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let totalScore = 0;
    let withModified = 0;
    let stale = 0;
    let updatedLastYear = 0;

    for (const page of crawl.pages) {
      let s = 0;
      const mod = parseDate(page.modifiedDate);
      const pub = parseDate(page.publishedDate);

      if (mod) {
        withModified += 1;
        s += 30;
        const daysSince = (Date.now() - mod.getTime()) / 86_400_000;
        if (daysSince < 180) {
          s += 35;
          updatedLastYear += 1;
        } else if (daysSince < 365) {
          s += 20;
          updatedLastYear += 1;
        } else {
          stale += 1;
          findings.push({
            id: uid('f'),
            severity: 'medium',
            category: 'freshness',
            title: 'Contenido sin actualizar (>1 año)',
            description: `Última modificación: hace ${Math.round(daysSince)} días. Considera refrescar.`,
            pageUrl: page.finalUrl,
          });
        }
      } else {
        findings.push({
          id: uid('f'),
          severity: 'high',
          category: 'freshness',
          title: 'Sin dateModified visible',
          description:
            'Expón dateModified en JSON-LD Article y como <time> en la página. Es la señal #1 que usan los LLMs para frescura.',
          pageUrl: page.finalUrl,
        });
      }
      if (pub) s += 15;
      if (page.html.includes('<time')) s += 10;

      totalScore += clamp(s);
    }

    const n = Math.max(crawl.pages.length, 1);
    metrics.withModifiedPct = Math.round((withModified / n) * 100);
    metrics.updatedLastYearPct = Math.round((updatedLastYear / n) * 100);
    metrics.stalePages = stale;

    return {
      id: 'freshness',
      name: 'Frescura del contenido',
      category: 'freshness',
      score: Math.round(totalScore / n),
      weight: CATEGORY_WEIGHTS.freshness,
      passed: withModified === crawl.pages.length && stale === 0,
      findings,
      metrics,
    };
  },
};

function parseDate(input: string | null): Date | null {
  if (!input) return null;
  const d = new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}
