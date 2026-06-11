import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

export const multimodalCheck: GeoCheck = {
  id: 'multimodal',
  name: 'Accesibilidad multimodal',
  category: 'multimodal',
  weight: CATEGORY_WEIGHTS.multimodal,
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let totalImgs = 0;
    let imgsWithAlt = 0;
    let imgsWithMeaningfulAlt = 0;
    let pagesWithFigure = 0;

    for (const page of crawl.pages) {
      totalImgs += page.images.length;
      for (const img of page.images) {
        if (img.alt && img.alt.trim().length > 0) {
          imgsWithAlt += 1;
          if (img.alt.trim().length >= 8) imgsWithMeaningfulAlt += 1;
        }
      }
      if (page.html.includes('<figure')) pagesWithFigure += 1;

      const withoutAlt = page.images.filter((i) => !i.alt || i.alt.trim() === '').length;
      if (withoutAlt > 0) {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'multimodal',
          title: `${withoutAlt} imagen(es) sin alt`,
          description:
            'Los LLMs multimodales utilizan alt text como anclaje semántico. Sin alt, la imagen es invisible para ellos.',
          pageUrl: page.finalUrl,
        });
      }
    }

    if (totalImgs === 0) {
      return {
        id: 'multimodal',
        name: 'Accesibilidad multimodal',
        category: 'multimodal',
        score: 60,
        weight: CATEGORY_WEIGHTS.multimodal,
        passed: true,
        findings: [
          {
            id: uid('f'),
            severity: 'info',
            category: 'multimodal',
            title: 'Sin imágenes detectadas',
            description: 'Considera añadir imágenes con alt descriptivo y figcaption.',
          },
        ],
        metrics: { totalImgs: 0 },
      };
    }

    const altCoverage = imgsWithAlt / totalImgs;
    const meaningfulCoverage = imgsWithMeaningfulAlt / totalImgs;
    const figureRatio = pagesWithFigure / Math.max(crawl.pages.length, 1);
    const score = clamp(Math.round(altCoverage * 50 + meaningfulCoverage * 35 + figureRatio * 15));

    metrics.totalImgs = totalImgs;
    metrics.altCoveragePct = Math.round(altCoverage * 100);
    metrics.meaningfulAltPct = Math.round(meaningfulCoverage * 100);
    metrics.pagesWithFigurePct = Math.round(figureRatio * 100);

    return {
      id: 'multimodal',
      name: 'Accesibilidad multimodal',
      category: 'multimodal',
      score,
      weight: CATEGORY_WEIGHTS.multimodal,
      passed: score >= 70,
      findings,
      metrics,
    };
  },
};
