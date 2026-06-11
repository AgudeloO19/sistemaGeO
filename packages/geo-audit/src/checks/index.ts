import { aiCrawlersCheck } from './ai-crawlers.js';
import { answerReadinessCheck } from './answer-readiness.js';
import { citabilityCheck } from './citability.js';
import { contentStructureCheck } from './content-structure.js';
import { eeatSignalsCheck } from './eeat-signals.js';
import { entityClarityCheck } from './entity-clarity.js';
import { freshnessCheck } from './freshness.js';
import { llmsTxtCheck } from './llms-txt.js';
import { multimodalCheck } from './multimodal.js';
import { schemaOrgCheck } from './schema-org.js';
import { semanticHtmlCheck } from './semantic-html.js';
import { technicalCheck } from './technical.js';
import type { GeoCheck } from './types.js';

export const ALL_CHECKS: GeoCheck[] = [
  schemaOrgCheck,
  answerReadinessCheck,
  eeatSignalsCheck,
  contentStructureCheck,
  semanticHtmlCheck,
  citabilityCheck,
  entityClarityCheck,
  llmsTxtCheck,
  aiCrawlersCheck,
  freshnessCheck,
  multimodalCheck,
  technicalCheck,
];
