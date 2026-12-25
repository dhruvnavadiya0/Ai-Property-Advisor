import {
  buildExtractionSystemPrompt,
  buildExtractionUserPrompt,
  EXTRACTION_JSON_SCHEMA,
} from './prompts';
import type { Preferences } from '@/lib/domain/preferences';

export async function callOllamaExtraction(params: {
  userMessage: string;
  currentPreferences: Preferences;
}): Promise<string> {
  const baseUrl = (process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434').replace(
    /\/+$/,
    ''
  );
  const model = process.env.OLLAMA_MODEL ?? 'qwen2.5:3b';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: EXTRACTION_JSON_SCHEMA,
        options: {
          temperature: 0.1,
          num_predict: 350,
        },
        messages: [
          { role: 'system', content: buildExtractionSystemPrompt() },
          {
            role: 'user',
            content: buildExtractionUserPrompt(
              params.userMessage,
              params.currentPreferences
            ),
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama returned HTTP ${res.status}`);
    }

    const payload = (await res.json()) as {
      message?: { content?: string };
    };
    const content = payload.message?.content;
    if (!content) {
      throw new Error('Ollama returned an empty response.');
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}
