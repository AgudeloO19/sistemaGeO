import type { LlmCompletionRequest, LlmCompletionResponse } from '@geo/shared';

export class GeminiProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'gemini-1.5-pro-latest',
  ) {}

  async complete(req: LlmCompletionRequest): Promise<LlmCompletionResponse> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const contents = req.messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: req.temperature ?? 0.2,
        maxOutputTokens: req.maxTokens ?? 4096,
      },
    };
    if (req.system) body.systemInstruction = { parts: [{ text: req.system }] };
    if (req.jsonSchema) {
      (body.generationConfig as Record<string, unknown>).responseMimeType = 'application/json';
    }

    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${await r.text()}`);
    const data = (await r.json()) as {
      candidates?: { content: { parts: { text: string }[] } }[];
      usageMetadata?: { promptTokenCount: number; candidatesTokenCount: number };
    };
    const text =
      data.candidates?.[0]?.content.parts.map((p) => p.text).join('') ?? '';
    return {
      provider: 'gemini',
      model: this.model,
      text,
      json: tryParseJson(text),
      usage: {
        inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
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
