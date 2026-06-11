import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

const VALUABLE_TYPES = new Set([
  'Article',
  'NewsArticle',
  'BlogPosting',
  'TechArticle',
  'FAQPage',
  'HowTo',
  'Product',
  'Organization',
  'Person',
  'WebSite',
  'BreadcrumbList',
  'Event',
  'Recipe',
  'Course',
  'LocalBusiness',
  'VideoObject',
  'Review',
  'AggregateRating',
]);

export const schemaOrgCheck: GeoCheck = {
  id: 'schema-org',
  name: 'Datos estructurados schema.org (JSON-LD)',
  category: 'schema',
  weight: CATEGORY_WEIGHTS.schema,
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    const allTypes = new Set<string>();
    let pagesWithJsonLd = 0;
    let totalJsonLdBlocks = 0;

    for (const page of crawl.pages) {
      if (page.jsonLd.length === 0) {
        findings.push({
          id: uid('f'),
          severity: 'high',
          category: 'schema',
          title: 'Página sin JSON-LD',
          description: `La página ${page.finalUrl} no expone datos estructurados schema.org. Los LLMs dependen fuertemente de JSON-LD para entender entidades, autores, fechas y relaciones.`,
          pageUrl: page.finalUrl,
        });
        continue;
      }
      pagesWithJsonLd += 1;
      totalJsonLdBlocks += page.jsonLd.length;
      for (const block of page.jsonLd) {
        collectTypes(block, allTypes);
      }
    }

    const hasArticleLike =
      allTypes.has('Article') || allTypes.has('NewsArticle') || allTypes.has('BlogPosting');
    const hasOrg = allTypes.has('Organization') || allTypes.has('LocalBusiness');
    const hasBreadcrumb = allTypes.has('BreadcrumbList');
    const hasFaq = allTypes.has('FAQPage');

    if (!hasArticleLike && crawl.pages.some((p) => p.wordCount > 400)) {
      findings.push({
        id: uid('f'),
        severity: 'high',
        category: 'schema',
        title: 'Falta tipo Article / BlogPosting',
        description:
          'Las páginas con contenido editorial deberían declarar Article, NewsArticle o BlogPosting con autor, datePublished y publisher.',
      });
    }
    if (!hasOrg) {
      findings.push({
        id: uid('f'),
        severity: 'medium',
        category: 'schema',
        title: 'Falta entidad Organization',
        description:
          'Sin Organization (logo, sameAs, contactPoint), los LLMs no pueden establecer la identidad del editor del sitio.',
      });
    }
    if (!hasBreadcrumb && crawl.pages.length > 1) {
      findings.push({
        id: uid('f'),
        severity: 'low',
        category: 'schema',
        title: 'Sin BreadcrumbList',
        description:
          'BreadcrumbList ayuda a que un LLM ubique cada URL dentro de la jerarquía del sitio.',
      });
    }
    if (!hasFaq && crawl.pages.some((p) => detectFaqShape(p.headings))) {
      findings.push({
        id: uid('f'),
        severity: 'medium',
        category: 'schema',
        title: 'Hay contenido tipo FAQ sin schema FAQPage',
        description:
          'Detectamos preguntas en los encabezados pero ninguna página marcada con FAQPage. Es uno de los schemas que más aporta a la citabilidad.',
      });
    }

    const typeList = [...allTypes];
    const coverage = pagesWithJsonLd / Math.max(crawl.pages.length, 1);
    const richness = clamp((typeList.length / 5) * 100);
    const score = clamp(Math.round(coverage * 70 + (richness / 100) * 30));

    metrics.pagesWithJsonLd = pagesWithJsonLd;
    metrics.totalBlocks = totalJsonLdBlocks;
    metrics.distinctTypes = typeList.length;
    metrics.types = typeList.sort().join(', ');
    metrics.coveragePct = Math.round(coverage * 100);

    return {
      id: 'schema-org',
      name: 'Datos estructurados schema.org (JSON-LD)',
      category: 'schema',
      score,
      weight: CATEGORY_WEIGHTS.schema,
      passed: score >= 70 && findings.every((f) => f.severity !== 'critical'),
      findings,
      metrics,
    };
  },
};

function collectTypes(node: unknown, into: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;
  if (obj['@graph'] && Array.isArray(obj['@graph'])) {
    for (const child of obj['@graph']) collectTypes(child, into);
  }
  const t = obj['@type'];
  if (typeof t === 'string') {
    if (VALUABLE_TYPES.has(t) || true) into.add(t);
  } else if (Array.isArray(t)) {
    for (const v of t) if (typeof v === 'string') into.add(v);
  }
}

function detectFaqShape(headings: { level: number; text: string }[]): boolean {
  const questions = headings.filter((h) => h.text.includes('?') || /^(qué|cómo|cuándo|por qué|where|how|what|when|why)\b/i.test(h.text));
  return questions.length >= 3;
}
