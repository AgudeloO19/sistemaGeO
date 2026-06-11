import { CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

/**
 * Entity clarity: cuán fácil es para el knowledge graph asociar el sitio a
 * una entidad canónica. Buenas señales: Organization en JSON-LD con `sameAs`
 * apuntando a Wikidata, LinkedIn, Crunchbase, etc.
 */
export const entityClarityCheck: GeoCheck = {
  id: 'entity-clarity',
  name: 'Claridad de entidad',
  category: 'entity-clarity',
  weight: CATEGORY_WEIGHTS['entity-clarity'],
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};
    let totalScore = 0;
    let foundSameAs = 0;
    let foundLogo = 0;
    let foundOrgName = 0;
    let wikidataLinked = false;
    let wikipediaLinked = false;

    for (const page of crawl.pages) {
      let s = 0;
      const orgs = page.jsonLd.filter(
        (b) => typeof b === 'object' && b !== null && hasType(b, ['Organization', 'LocalBusiness', 'Person']),
      );
      const sameAsAll: string[] = [];
      let hasLogo = false;
      let hasName = false;
      for (const org of orgs) {
        const o = org as Record<string, unknown>;
        if (typeof o.name === 'string') hasName = true;
        if (typeof o.logo === 'string' || typeof o.logo === 'object') hasLogo = true;
        const sa = o.sameAs;
        if (Array.isArray(sa)) sameAsAll.push(...sa.filter((x): x is string => typeof x === 'string'));
        else if (typeof sa === 'string') sameAsAll.push(sa);
      }
      if (hasName) {
        foundOrgName += 1;
        s += 20;
      }
      if (hasLogo) {
        foundLogo += 1;
        s += 15;
      }
      if (sameAsAll.length > 0) {
        foundSameAs += 1;
        s += 20;
      }
      if (sameAsAll.some((u) => u.includes('wikidata.org'))) {
        wikidataLinked = true;
        s += 20;
      }
      if (sameAsAll.some((u) => u.includes('wikipedia.org'))) {
        wikipediaLinked = true;
        s += 15;
      }
      if (sameAsAll.length >= 3) s += 10;
      totalScore += clamp(s);

      if (orgs.length === 0) {
        findings.push({
          id: uid('f'),
          severity: 'high',
          category: 'entity-clarity',
          title: 'Sin Organization/Person en JSON-LD',
          description:
            'Sin una entidad canónica declarada, el LLM no puede asociar el sitio a una empresa o persona específica.',
          pageUrl: page.finalUrl,
        });
      } else if (sameAsAll.length === 0) {
        findings.push({
          id: uid('f'),
          severity: 'medium',
          category: 'entity-clarity',
          title: 'Organization sin sameAs',
          description:
            'Añade sameAs apuntando a Wikidata, LinkedIn, Crunchbase, GitHub, X/Twitter, etc.',
          pageUrl: page.finalUrl,
        });
      }
    }

    if (!wikidataLinked) {
      findings.push({
        id: uid('f'),
        severity: 'medium',
        category: 'entity-clarity',
        title: 'Sin enlace a Wikidata',
        description:
          'Wikidata es la fuente canónica que usan ChatGPT/Claude/Gemini para resolver entidades.',
      });
    }
    if (!wikipediaLinked) {
      findings.push({
        id: uid('f'),
        severity: 'low',
        category: 'entity-clarity',
        title: 'Sin enlace a Wikipedia',
        description:
          'Si tu marca o persona tiene página de Wikipedia, enlázala con sameAs para reforzar la identidad.',
      });
    }

    const score = Math.round(totalScore / Math.max(crawl.pages.length, 1));
    metrics.foundOrgName = foundOrgName;
    metrics.foundLogo = foundLogo;
    metrics.foundSameAs = foundSameAs;
    metrics.wikidataLinked = wikidataLinked;
    metrics.wikipediaLinked = wikipediaLinked;

    return {
      id: 'entity-clarity',
      name: 'Claridad de entidad',
      category: 'entity-clarity',
      score,
      weight: CATEGORY_WEIGHTS['entity-clarity'],
      passed: score >= 70,
      findings,
      metrics,
    };
  },
};

function hasType(node: unknown, types: string[]): boolean {
  if (!node || typeof node !== 'object') return false;
  const t = (node as Record<string, unknown>)['@type'];
  if (typeof t === 'string') return types.includes(t);
  if (Array.isArray(t)) return t.some((v) => typeof v === 'string' && types.includes(v));
  return false;
}
