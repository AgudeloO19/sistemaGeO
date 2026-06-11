import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

export const contentStructureCheck: GeoCheck = {
  id: 'content-structure',
  name: 'Estructura del contenido',
  category: 'content-structure',
  weight: CATEGORY_WEIGHTS['content-structure'],
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let totalScore = 0;

    for (const page of crawl.pages) {
      let s = 0;
      const h1s = page.headings.filter((h) => h.level === 1);
      const h2s = page.headings.filter((h) => h.level === 2);

      if (h1s.length === 1) s += 25;
      else
        findings.push({
          id: uid('f'),
          severity: h1s.length === 0 ? 'high' : 'medium',
          category: 'content-structure',
          title: h1s.length === 0 ? 'Falta H1' : 'Múltiples H1',
          description:
            h1s.length === 0
              ? 'La página no tiene H1. Sin un H1 único, un LLM no identifica el tema principal.'
              : `Se detectaron ${h1s.length} H1. Debe haber exactamente uno.`,
          pageUrl: page.finalUrl,
        });

      if (h2s.length >= 2) s += 20;
      if (h2s.length >= 5) s += 10;
      if (page.wordCount >= 300) s += 15;
      if (page.wordCount >= 800) s += 10;
      if (page.title && page.title.length >= 10 && page.title.length <= 70) s += 10;
      if (page.description && page.description.length >= 50 && page.description.length <= 165)
        s += 10;

      if (!page.description) {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'content-structure',
          title: 'Sin meta description',
          description:
            'La meta description ayuda a los LLMs a generar previews precisos y mejora el CTR.',
          pageUrl: page.finalUrl,
        });
      }
      if (page.wordCount < 250 && !/\/(category|tag|author|search)\//.test(page.finalUrl)) {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'content-structure',
          title: 'Contenido muy corto',
          description: `Sólo ${page.wordCount} palabras. Bajo umbral mínimo para ser citado por motores generativos.`,
          pageUrl: page.finalUrl,
        });
      }
      totalScore += clamp(s);
    }

    const n = Math.max(crawl.pages.length, 1);
    const score = Math.round(totalScore / n);
    metrics.avgWords = Math.round(
      crawl.pages.reduce((a, p) => a + p.wordCount, 0) / n,
    );
    metrics.avgHeadings = Math.round(
      crawl.pages.reduce((a, p) => a + p.headings.length, 0) / n,
    );

    return {
      id: 'content-structure',
      name: 'Estructura del contenido',
      category: 'content-structure',
      score,
      weight: CATEGORY_WEIGHTS['content-structure'],
      passed: score >= 70,
      findings,
      metrics,
    };
  },
};
