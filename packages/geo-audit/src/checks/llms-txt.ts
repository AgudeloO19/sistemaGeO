import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

/**
 * llms.txt: estándar emergente (llmstxt.org) que ofrece a los LLMs un índice
 * curado del sitio en markdown. Es la equivalencia para LLMs de robots.txt.
 */
export const llmsTxtCheck: GeoCheck = {
  id: 'llms-txt',
  name: 'Archivo llms.txt',
  category: 'llms-txt',
  weight: CATEGORY_WEIGHTS['llms-txt'],
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let score = 0;

    if (!crawl.llmsTxt.found) {
      findings.push({
        id: uid('f'),
        severity: 'medium',
        category: 'llms-txt',
        title: 'Sin /llms.txt',
        description:
          'No existe /llms.txt. Es la forma estándar de proveer a los LLMs un índice curado en Markdown del contenido importante del sitio.',
      });
    } else {
      const raw = crawl.llmsTxt.raw ?? '';
      score += 50;
      if (raw.startsWith('# ')) score += 15;
      if (/^>/m.test(raw)) score += 10; // resumen blockquote
      if (/\n## /m.test(raw)) score += 15;
      if (raw.includes('llms-full.txt') || raw.length > 1000) score += 10;
      metrics.sizeBytes = raw.length;
      metrics.sections = (raw.match(/^## /gm) ?? []).length;
    }

    metrics.url = crawl.llmsTxt.url;
    metrics.found = crawl.llmsTxt.found;

    return {
      id: 'llms-txt',
      name: 'Archivo llms.txt',
      category: 'llms-txt',
      score: clamp(score),
      weight: CATEGORY_WEIGHTS['llms-txt'],
      passed: crawl.llmsTxt.found && score >= 70,
      findings,
      metrics,
    };
  },
};
