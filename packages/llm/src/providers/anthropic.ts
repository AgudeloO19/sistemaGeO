import type { LlmCompletionRequest, LlmCompletionResponse } from '@geo/shared';

export class AnthropicProvider {
  private readonly endpoint = 'https://api.anthropic.com/v1/messages';

  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'claude-opus-4-7',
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
    if (req.system) body.system = req.system;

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
      usage: { input_tokens: number; output_tokens: number };
    };
    const text = data.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
    return {
      provider: 'anthropic',
      model: this.model,
      text,
      json: tryParseJson(text),
      usage: { inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens },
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
