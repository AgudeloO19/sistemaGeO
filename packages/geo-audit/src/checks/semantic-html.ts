import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

export const semanticHtmlCheck: GeoCheck = {
  id: 'semantic-html',
  name: 'HTML semántico',
  category: 'semantic-html',
  weight: CATEGORY_WEIGHTS['semantic-html'],
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let totalScore = 0;

    for (const page of crawl.pages) {
      const html = page.html;
      let s = 0;
      const checks: [RegExp, number, string][] = [
        [/<main\b/i, 15, 'main'],
        [/<article\b/i, 15, 'article'],
        [/<header\b/i, 8, 'header'],
        [/<footer\b/i, 8, 'footer'],
        [/<nav\b/i, 8, 'nav'],
        [/<section\b/i, 10, 'section'],
        [/<aside\b/i, 5, 'aside'],
        [/<figure\b/i, 5, 'figure'],
        [/<time\b/i, 8, 'time'],
        [/<address\b/i, 5, 'address'],
      ];
      const missing: string[] = [];
      for (const [re, pts, name] of checks) {
        if (re.test(html)) s += pts;
        else missing.push(name);
      }
      // Penalización por div-soup
      const divCount = (html.match(/<div\b/gi) ?? []).length;
      const semCount =
        (html.match(/<(main|article|section|header|footer|nav|aside)\b/gi) ?? []).length;
      const ratio = semCount / Math.max(divCount, 1);
      if (ratio < 0.05) {
        findings.push({
          id: uid('f'),
          severity: 'high',
          category: 'semantic-html',
          title: 'HTML predominantemente <div>',
          description: `Ratio semántico/div=${ratio.toFixed(2)}. Reemplaza divs por landmarks reales (main, article, section).`,
          pageUrl: page.finalUrl,
        });
      }
      if (missing.length > 4) {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'semantic-html',
          title: `Faltan landmarks: ${missing.slice(0, 5).join(', ')}`,
          description:
            'Los LLMs usan landmarks para delimitar el contenido principal y descartar navegación/footer.',
          pageUrl: page.finalUrl,
        });
      }
      totalScore += clamp(s);
    }

    const score = Math.round(totalScore / Math.max(crawl.pages.length, 1));
    metrics.checkedLandmarks = 10;

    return {
      id: 'semantic-html',
      name: 'HTML semántico',
      category: 'semantic-html',
      score,
      weight: CATEGORY_WEIGHTS['semantic-html'],
      passed: score >= 70,
      findings,
      metrics,
    };
  },
};
