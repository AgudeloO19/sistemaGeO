import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

/**
 * E-E-A-T: Experience, Expertise, Authoritativeness, Trustworthiness.
 * Para GEO importa porque los LLMs aprenden a confiar más en fuentes con:
 *  - autor identificable
 *  - bio / credenciales
 *  - fecha de publicación + modificación
 *  - identidad organizacional
 *  - políticas de privacidad y about visibles
 */
export const eeatSignalsCheck: GeoCheck = {
  id: 'eeat-signals',
  name: 'Señales E-E-A-T',
  category: 'eeat',
  weight: CATEGORY_WEIGHTS.eeat,
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};

    let authorCovered = 0;
    let dateCovered = 0;
    let modifiedCovered = 0;
    let hasAboutLink = false;
    let hasContactLink = false;
    let hasPrivacyLink = false;

    for (const page of crawl.pages) {
      const authorFromLd = extractFromJsonLd(page.jsonLd, ['author', 'name']);
      const dateFromLd = extractFromJsonLd(page.jsonLd, ['datePublished']);
      const modFromLd = extractFromJsonLd(page.jsonLd, ['dateModified']);

      if (page.author || authorFromLd) authorCovered += 1;
      else
        findings.push({
          id: uid('f'),
          severity: 'high',
          category: 'eeat',
          title: 'Página sin autor identificable',
          description:
            'Sin author + sameAs (LinkedIn/ORCID), un LLM no puede ponderar autoridad. Añade autor en JSON-LD Article.',
          pageUrl: page.finalUrl,
        });

      if (page.publishedDate || dateFromLd) dateCovered += 1;
      if (page.modifiedDate || modFromLd) modifiedCovered += 1;

      for (const link of page.links) {
        const t = link.text.toLowerCase();
        const h = link.href.toLowerCase();
        if (/about|acerca|quiénes|nosotros|about-us/.test(t + h)) hasAboutLink = true;
        if (/contact|contacto/.test(t + h)) hasContactLink = true;
        if (/privacy|privacidad|política/.test(t + h)) hasPrivacyLink = true;
      }
    }

    if (!hasAboutLink) {
      findings.push({
        id: uid('f'),
        severity: 'medium',
        category: 'eeat',
        title: 'Sin página About visible',
        description:
          'Una página About con bio del equipo, misión y sameAs externos refuerza la autoridad para GEO.',
      });
    }
    if (!hasPrivacyLink) {
      findings.push({
        id: uid('f'),
        severity: 'low',
        category: 'eeat',
        title: 'Sin enlace a política de privacidad',
        description: 'Es una señal de trustworthiness que evaluan los LLMs.',
      });
    }
    if (!hasContactLink) {
      findings.push({
        id: uid('f'),
        severity: 'low',
        category: 'eeat',
        title: 'Sin información de contacto',
        description: 'Contactabilidad real es señal de organización legítima.',
      });
    }

    const n = Math.max(crawl.pages.length, 1);
    const subscores = [
      (authorCovered / n) * 30,
      (dateCovered / n) * 20,
      (modifiedCovered / n) * 15,
      hasAboutLink ? 15 : 0,
      hasContactLink ? 10 : 0,
      hasPrivacyLink ? 10 : 0,
    ];
    const score = clamp(Math.round(subscores.reduce((a, b) => a + b, 0)));

    metrics.authorCoveragePct = Math.round((authorCovered / n) * 100);
    metrics.publishedDateCoveragePct = Math.round((dateCovered / n) * 100);
    metrics.modifiedDateCoveragePct = Math.round((modifiedCovered / n) * 100);
    metrics.hasAboutLink = hasAboutLink;
    metrics.hasContactLink = hasContactLink;
    metrics.hasPrivacyLink = hasPrivacyLink;

    return {
      id: 'eeat-signals',
      name: 'Señales E-E-A-T',
      category: 'eeat',
      score,
      weight: CATEGORY_WEIGHTS.eeat,
      passed: score >= 70,
      findings,
      metrics,
    };
  },
};

function extractFromJsonLd(blocks: unknown[], path: string[]): string | null {
  for (const block of blocks) {
    const r = walk(block, path);
    if (r) return r;
  }
  return null;
}

function walk(node: unknown, path: string[]): string | null {
  if (!node || typeof node !== 'object') return null;
  const obj = node as Record<string, unknown>;
  if (Array.isArray(obj['@graph'])) {
    for (const child of obj['@graph']) {
      const r = walk(child, path);
      if (r) return r;
    }
  }
  let cursor: unknown = obj;
  for (const key of path) {
    if (!cursor || typeof cursor !== 'object') return null;
    cursor = (cursor as Record<string, unknown>)[key];
    if (Array.isArray(cursor)) cursor = cursor[0];
  }
  return typeof cursor === 'string' ? cursor : null;
}
