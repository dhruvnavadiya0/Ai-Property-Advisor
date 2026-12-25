import {
  normalizeAmenity,
  normalizeArea,
  SUPPORTED_AREAS,
  type Preferences,
  type SupportedAmenity,
} from '@/lib/domain/preferences';
import { callGeminiExtraction } from './gemini';
import { callOllamaExtraction } from './ollama';
import { AiExtractionSchema, type AiExtraction } from './schemas';

export type AiProviderName = 'ollama' | 'gemini';

export interface ExtractionOutcome {
  ok: true;
  provider: AiProviderName;
  latencyMs: number;
  extraction: AiExtraction;
  normalizedUpdates: Partial<Preferences>;
}

export interface ExtractionFailure {
  ok: false;
  provider: AiProviderName;
  latencyMs: number;
  reason: string;
}

export function getConfiguredProvider(): AiProviderName {
  return process.env.AI_PROVIDER?.trim().toLowerCase() === 'ollama'
    ? 'ollama'
    : 'gemini';
}

function normalizeExtractedUpdates(
  extraction: AiExtraction
): { updates: Partial<Preferences>; unknownArea?: string } {
  const raw = extraction.updates;
  const updates: Partial<Preferences> = {};

  if (raw.area !== undefined) {
    if (raw.area === null) {
      updates.area = null;
    } else {
      const normalized = normalizeArea(raw.area);
      if (!normalized) {
        return { updates, unknownArea: raw.area };
      }
      updates.area = normalized;
    }
  }

  if (raw.bhk !== undefined) updates.bhk = raw.bhk;
  if (raw.budgetMinInr !== undefined) updates.budgetMinInr = raw.budgetMinInr;
  if (raw.budgetMaxInr !== undefined) updates.budgetMaxInr = raw.budgetMaxInr;
  if (raw.propertyType !== undefined) updates.propertyType = raw.propertyType;
  if (raw.nearStation !== undefined) updates.nearStation = raw.nearStation;

  if (raw.requiredAmenities !== undefined) {
    const valid = raw.requiredAmenities
      .map(normalizeAmenity)
      .filter((a): a is SupportedAmenity => a !== null);
    updates.requiredAmenities = Array.from(new Set(valid));
  }

  if (raw.preferredAmenities !== undefined) {
    const valid = raw.preferredAmenities
      .map(normalizeAmenity)
      .filter((a): a is SupportedAmenity => a !== null);
    updates.preferredAmenities = Array.from(new Set(valid));
  }

  return { updates };
}

export async function extractPreferencesWithAi(params: {
  userMessage: string;
  currentPreferences: Preferences;
}): Promise<ExtractionOutcome | ExtractionFailure> {
  const provider = getConfiguredProvider();
  const startedAt = Date.now();

  const invoke = () =>
    provider === 'gemini'
      ? callGeminiExtraction(params)
      : callOllamaExtraction(params);

  let lastError = 'AI provider failed';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const rawJson = await invoke();
      const parsedJson = JSON.parse(rawJson);
      const validated = AiExtractionSchema.safeParse(parsedJson);
      if (!validated.success) {
        lastError = `Malformed AI output: ${validated.error.issues[0]?.message ?? 'invalid schema'}`;
        continue;
      }

      const extraction = validated.data;
      const { updates, unknownArea } = normalizeExtractedUpdates(extraction);

      if (unknownArea) {
        return {
          ok: true,
          provider,
          latencyMs: Date.now() - startedAt,
          extraction: {
            intent: 'clarify',
            updates: {},
            clearFields: [],
            clarification: `We currently only cover ${SUPPORTED_AREAS.join(', ')} in this demo. Which of those areas would you like to search?`,
          },
          normalizedUpdates: {},
        };
      }

      // Guard min <= max
      const nextMin =
        updates.budgetMinInr !== undefined
          ? updates.budgetMinInr
          : params.currentPreferences.budgetMinInr;
      const nextMax =
        updates.budgetMaxInr !== undefined
          ? updates.budgetMaxInr
          : params.currentPreferences.budgetMaxInr;

      if (nextMin != null && nextMax != null && nextMin > nextMax) {
        return {
          ok: true,
          provider,
          latencyMs: Date.now() - startedAt,
          extraction: {
            intent: 'clarify',
            updates: {},
            clearFields: [],
            clarification:
              'Your minimum budget appears higher than your maximum budget. Please specify a valid budget range.',
          },
          normalizedUpdates: {},
        };
      }

      return {
        ok: true,
        provider,
        latencyMs: Date.now() - startedAt,
        extraction,
        normalizedUpdates: updates,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Unknown AI error';
      // If connection refused / provider offline, don't waste time retrying
      if (
        lastError.includes('ECONNREFUSED') ||
        lastError.includes('fetch failed') ||
        lastError.includes('not configured')
      ) {
        break;
      }
    }
  }

  return {
    ok: false,
    provider,
    latencyMs: Date.now() - startedAt,
    reason: lastError,
  };
}
