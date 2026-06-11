import type { LlmCompletionRequest, LlmCompletionResponse } from '@geo/shared';

export class AnthropicProvider {
  private readonly endpoint = 'https://api.anthropic.com/v1/messages';

  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'claude-haiku-4-5',
  ) {}

  async complete(req: LlmCompletionRequest): Promise<LlmCompletionResponse> {
    const body: Record<string, unknown> = {
      model: this.model,
      max_tokens: req.maxTokens ?? 4096,
      temperature: req.temperature ?? 0.2,
      messages: req.messages.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    };

    // Anthropic prompt caching: marca el system prompt como cacheable.
    // El system prompt persistente de cada agente BMAD pesa ~500-1000 tokens y
    // se repite en cada llamada → al cachearlo, se paga 1 vez (write) y luego
    // se lee al 10% del coste normal.
    // Min cacheable: 1024 tokens (haiku), 2048 (sonnet/opus).
    if (req.system) {
      if (req.cacheSystem) {
        body.system = [
          { type: 'text', text: req.system, cache_control: { type: 'ephemeral' } },
        ];
      } else {
        body.system = req.system;
      }
    }

    const r = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`Anthropic ${r.status}: ${await r.text()}`);
    const data = (await r.json()) as {
      content: { type: string; text: string }[];
      usage: {
        input_tokens: number;
        output_tokens: number;
        cache_creation_input_tokens?: number;
        cache_read_input_tokens?: number;
      };
    };
    const text = data.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
    return {
      provider: 'anthropic',
      model: this.model,
      text,
      json: tryParseJson(text),
      usage: {
        inputTokens: data.usage.input_tokens,
        outputTokens: data.usage.output_tokens,
        cachedInputTokens: data.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: data.usage.cache_creation_input_tokens ?? 0,
      },
    };
  }
}

function tryParseJson(text: string): unknown {
  const fenced = text.match(/```json\s*([\s\S]*?)```/);
  const candidate = fenced?.[1] ?? text;
  try {
    return JSON.parse(candidate);
  } catch {
    return undefined;
  }
}
