import type { LlmCompletionRequest, LlmCompletionResponse, LlmProvider } from '@geo/shared';
import { AnthropicProvider } from './providers/anthropic.js';
import { GeminiProvider } from './providers/gemini.js';
import { OpenAiProvider } from './providers/openai.js';

export interface RouterConfig {
  default: LlmProvider;
  /** Mapeo rol BMAD → proveedor */
  byRole?: Record<string, LlmProvider>;
  anthropic?: { apiKey: string; model?: string };
  openai?: { apiKey: string; model?: string };
  gemini?: { apiKey: string; model?: string };
}

export interface CallOptions {
  role?: string;
  fallback?: boolean;
}

/**
 * Router LLM con soporte para Claude, OpenAI y Gemini.
 *
 * - El rol BMAD (`geo-analyst`, `content-strategist`, …) decide el proveedor.
 * - Si el proveedor preferido falla y `fallback=true`, se intenta con el
 *   siguiente proveedor disponible en orden: claude → openai → gemini.
 */
export class LlmRouter {
  private readonly providers: Partial<
    Record<LlmProvider, AnthropicProvider | OpenAiProvider | GeminiProvider>
  > = {};

  constructor(private readonly cfg: RouterConfig) {
    if (cfg.anthropic?.apiKey) {
      this.providers.anthropic = new AnthropicProvider(cfg.anthropic.apiKey, cfg.anthropic.model);
    }
    if (cfg.openai?.apiKey) {
      this.providers.openai = new OpenAiProvider(cfg.openai.apiKey, cfg.openai.model);
    }
    if (cfg.gemini?.apiKey) {
      this.providers.gemini = new GeminiProvider(cfg.gemini.apiKey, cfg.gemini.model);
    }

    if (Object.keys(this.providers).length === 0) {
      throw new Error(
        'LlmRouter: no se configuró ningún proveedor (anthropic/openai/gemini).',
      );
    }
  }

  hasProvider(p: LlmProvider): boolean {
    return Boolean(this.providers[p]);
  }

  availableProviders(): LlmProvider[] {
    return Object.keys(this.providers) as LlmProvider[];
  }

  resolveProvider(role?: string): LlmProvider {
    const preferred = (role && this.cfg.byRole?.[role]) || this.cfg.default;
    if (this.providers[preferred]) return preferred;
    const fallback = this.availableProviders()[0];
    if (!fallback) throw new Error('No hay proveedores LLM disponibles');
    return fallback;
  }

  async complete(req: LlmCompletionRequest, opts: CallOptions = {}): Promise<LlmCompletionResponse> {
    const order = this.buildOrder(opts.role, opts.fallback ?? true);
    let lastError: unknown;
    for (const p of order) {
      const provider = this.providers[p];
      if (!provider) continue;
      try {
        return await provider.complete(req);
      } catch (err) {
        lastError = err;
      }
    }
    throw new Error(`Todos los proveedores LLM fallaron: ${(lastError as Error)?.message}`);
  }

  private buildOrder(role: string | undefined, fallback: boolean): LlmProvider[] {
    const primary = this.resolveProvider(role);
    if (!fallback) return [primary];
    const rest = (['anthropic', 'openai', 'gemini'] as LlmProvider[]).filter(
      (p) => p !== primary && this.providers[p],
    );
    return [primary, ...rest];
  }
}
