#!/usr/bin/env node
import { BmadOrchestrator } from '@geo/bmad';
import { crawl } from '@geo/crawler';
import { runAudit } from '@geo/geo-audit';
import { LlmRouter, type RouterConfig } from '@geo/llm';
import { aggregateScore, type LlmProvider, type Recommendation } from '@geo/shared';

async function main() {
  const args = process.argv.slice(2);
  const [cmd, target] = args;

  if (cmd !== 'audit' || !target) {
    console.log(`Uso:
  geo audit <url> [--no-bmad] [--max-pages=10] [--out=audit.json]`);
    process.exit(1);
  }

  const maxPages = arg(args, '--max-pages') ?? '10';
  const out = arg(args, '--out');
  const skipBmad = args.includes('--no-bmad');

  console.log(`▶ Crawling ${target}...`);
  const crawlResult = await crawl(target, { maxPages: Number.parseInt(maxPages, 10) });
  console.log(`  · ${crawlResult.pages.length} página(s) recolectada(s)`);
  console.log(`  · WordPress: ${crawlResult.fingerprint.wordpress.detected ? 'sí' : 'no'}`);

  console.log(`▶ Ejecutando checks GEO...`);
  const checks = await runAudit(crawlResult);
  const score = aggregateScore(checks);
  console.log(`  · Score global: ${score.overall} (${score.grade})`);

  let recommendations: Recommendation[] = [];
  if (!skipBmad) {
    try {
      console.log(`▶ Convocando equipo BMAD...`);
      const router = buildRouter();
      const orchestrator = new BmadOrchestrator(router);
      const out = await orchestrator.orchestrate(crawlResult, checks);
      recommendations = out.recommendations;
      console.log(`  · ${recommendations.length} recomendaciones priorizadas`);
    } catch (err) {
      console.error(`  ⚠ BMAD falló: ${(err as Error).message}`);
    }
  }

  const report = {
    rootUrl: target,
    score,
    fingerprint: crawlResult.fingerprint,
    checks,
    recommendations,
  };

  if (out) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(out, JSON.stringify(report, null, 2));
    console.log(`✓ Reporte escrito en ${out}`);
  } else {
    console.log('\nTop 5 recomendaciones:');
    for (const r of recommendations.slice(0, 5)) {
      console.log(`  [${r.severity}] ${r.title}`);
      console.log(`    → ${r.implementation.summary}`);
    }
  }
}

function arg(argv: string[], name: string): string | undefined {
  const found = argv.find((a) => a.startsWith(`${name}=`));
  return found?.slice(name.length + 1);
}

function buildRouter(): LlmRouter {
  const cfg: RouterConfig = {
    default: (process.env.GEO_LLM_DEFAULT as LlmProvider) || 'anthropic',
  };
  if (process.env.ANTHROPIC_API_KEY) {
    cfg.anthropic = {
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL,
    };
  }
  if (process.env.OPENAI_API_KEY) {
    cfg.openai = { apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL };
  }
  if (process.env.GOOGLE_API_KEY) {
    cfg.gemini = { apiKey: process.env.GOOGLE_API_KEY, model: process.env.GEMINI_MODEL };
  }
  return new LlmRouter(cfg);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
