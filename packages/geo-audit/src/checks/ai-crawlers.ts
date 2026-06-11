import { AI_BOTS, CATEGORY_WEIGHTS, type CheckFinding, clamp, uid } from '@geo/shared';
import type { GeoCheck } from './types.js';

export const aiCrawlersCheck: GeoCheck = {
  id: 'ai-crawlers',
  name: 'Política para crawlers IA',
  category: 'ai-crawlers',
  weight: CATEGORY_WEIGHTS['ai-crawlers'],
  run: ({ crawl }) => {
    const findings: CheckFinding[] = [];
    const metrics: Record<string, number | string | boolean> = {};

    const blocked = new Set(crawl.robots.blocksAiBots);
    const declared = new Set([...crawl.robots.allowsAiBots, ...crawl.robots.blocksAiBots]);
    const undeclared = AI_BOTS.filter((b) => !declared.has(b));

    let score = 0;
    if (crawl.robots.found) score += 20;
    if (crawl.robots.sitemaps.length > 0) score += 15;
    // Penalización fuerte por bloquear bots de motores generativos
    const importantBots = ['GPTBot', 'ChatGPT-User', 'ClaudeBot', 'Google-Extended', 'PerplexityBot'];
    const blockingImportant = importantBots.filter((b) => blocked.has(b));
    if (blockingImportant.length === 0) score += 50;
    else if (blockingImportant.length <= 1) score += 25;

    if (undeclared.length === 0) score += 15;
    else if (undeclared.length < 5) score += 10;

    if (!crawl.robots.found) {
      findings.push({
        id: uid('f'),
        severity: 'high',
        category: 'ai-crawlers',
        title: 'Sin robots.txt',
        description:
          'No se encontró /robots.txt. Crearlo permite declarar política para bots IA y exponer sitemaps.',
      });
    }
    for (const bot of blockingImportant) {
      findings.push({
        id: uid('f'),
        severity: 'critical',
        category: 'ai-crawlers',
        title: `Bloqueando ${bot}`,
        description: `robots.txt bloquea a ${bot}. Si quieres aparecer en su motor generativo, no debes bloquearlo.`,
      });
    }
    if (crawl.robots.sitemaps.length === 0 && crawl.robots.found) {
      findings.push({
        id: uid('f'),
        severity: 'medium',
        category: 'ai-crawlers',
        title: 'robots.txt sin Sitemap:',
        description: 'Añade `Sitemap: https://tu-dominio/sitemap.xml` para que los bots lo descubran rápido.',
      });
    }

    metrics.robotsFound = crawl.robots.found;
    metrics.sitemapDeclared = crawl.robots.sitemaps.length > 0;
    metrics.blockedAiBots = [...blocked].join(', ');
    metrics.undeclaredCount = undeclared.length;

    return {
      id: 'ai-crawlers',
      name: 'Política para crawlers IA',
      category: 'ai-crawlers',
      score: clamp(score),
      weight: CATEGORY_WEIGHTS['ai-crawlers'],
      passed: blockingImportant.length === 0 && crawl.robots.found,
      findings,
      metrics,
    };
  },
};
