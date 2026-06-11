import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

/**
 * Answer-readiness: cuán fácil es para un LLM extraer una respuesta directa.
 *
 * Señales positivas:
 *  - Párrafo inicial corto y declarativo (TL;DR)
 *  - Headings en forma de pregunta
 *  - Listas y tablas
 *  - Definiciones explícitas ("X es ...")
 *  - Frases cortas (alta lecturabilidad para extracción)
 */
export const answerReadinessCheck: GeoCheck = {
  id: 'answer-readiness',
  name: 'Listo para responder (answer-readiness)',
  category: 'answer-readiness',
  weight: CATEGORY_WEIGHTS['answer-readiness'],
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let pagesScore = 0;
    let questionHeadings = 0;
    let definitionLeads = 0;
    let avgSentenceLen = 0;

    for (const page of crawl.pages) {
      const sentences = page.textContent.split(/(?<=[.!?])\s+/).filter((s) => s.length > 0);
      const avg = sentences.length
        ? sentences.reduce((a, s) => a + s.split(' ').length, 0) / sentences.length
        : 0;
      avgSentenceLen += avg;

      const qHeadings = page.headings.filter((h) => h.text.includes('?')).length;
      questionHeadings += qHeadings;

      const intro = page.textContent.slice(0, 400);
      const introSentence = intro.split(/(?<=[.!?])\s+/)[0] ?? '';
      const isDefinition =
        /\b(es un|es una|es el|es la|is a|is an|refers to|se define como|se refiere a)\b/i.test(
          introSentence,
        );
      if (isDefinition) definitionLeads += 1;

      let pageScore = 0;
      if (isDefinition) pageScore += 25;
      if (qHeadings >= 1) pageScore += 20;
      if (qHeadings >= 3) pageScore += 10;
      if (avg > 0 && avg <= 22) pageScore += 20;
      else if (avg > 0 && avg <= 28) pageScore += 10;
      if (page.headings.filter((h) => h.level === 2).length >= 3) pageScore += 15;
      if (containsListOrTable(page.html)) pageScore += 10;

      pagesScore += clamp(pageScore);

      if (!isDefinition) {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'answer-readiness',
          title: 'Sin definición en la primera frase',
          description:
            'Los LLMs eligen la primera oración como respuesta corta. Empieza con "X es ..." o un TL;DR de una línea.',
          pageUrl: page.finalUrl,
        });
      }
      if (qHeadings === 0 && page.wordCount > 600) {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'answer-readiness',
          title: 'Sin headings en forma de pregunta',
          description:
            'Convertir subsecciones a preguntas ("¿Cómo funciona X?") las hace coincidir con consultas reales de usuarios.',
          pageUrl: page.finalUrl,
        });
      }
      if (avg > 30) {
        findings.push({
          id: uid('f'),
          severity: 'low',
          category: 'answer-readiness',
          title: 'Frases muy largas',
          description: `Promedio de ${Math.round(avg)} palabras por frase. Reducir a <22 mejora la extracción.`,
          pageUrl: page.finalUrl,
        });
      }
    }

    const score = crawl.pages.length === 0 ? 0 : Math.round(pagesScore / crawl.pages.length);
    metrics.questionHeadings = questionHeadings;
    metrics.definitionLeads = definitionLeads;
    metrics.avgSentenceLen = crawl.pages.length === 0 ? 0 : Math.round(avgSentenceLen / crawl.pages.length);

    return {
      id: 'answer-readiness',
      name: 'Listo para responder (answer-readiness)',
      category: 'answer-readiness',
      score,
      weight: CATEGORY_WEIGHTS['answer-readiness'],
      passed: score >= 70,
      findings,
      metrics,
    };
  },
};

function containsListOrTable(html: string): boolean {
  return /<(ul|ol|table)\b/i.test(html);
}
