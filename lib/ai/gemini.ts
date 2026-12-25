import { GoogleGenAI, Type } from '@google/genai';
import {
  PREFERENCE_KEYS,
  SUPPORTED_PROPERTY_TYPES,
  type Preferences,
} from '@/lib/domain/preferences';
import {
  buildExtractionSystemPrompt,
  buildExtractionUserPrompt,
} from './prompts';
import { ALLOWED_INTENTS } from './schemas';

export async function callGeminiExtraction(params: {
  userMessage: string;
  currentPreferences: Preferences;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('Gemini request timed out after 20s.')), 20_000);
  });

  const response = await Promise.race([
    ai.models.generateContent({
      model,
      contents: buildExtractionUserPrompt(params.userMessage, params.currentPreferences),
      config: {
        systemInstruction: buildExtractionSystemPrompt(),
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          required: ['intent', 'updates', 'clearFields', 'clarification'],
          properties: {
            intent: { type: Type.STRING, enum: [...ALLOWED_INTENTS] },
            updates: {
              type: Type.OBJECT,
              properties: {
                area: { type: Type.STRING, nullable: true },
                bhk: { type: Type.INTEGER, nullable: true },
                budgetMinInr: { type: Type.INTEGER, nullable: true },
                budgetMaxInr: { type: Type.INTEGER, nullable: true },
                propertyType: {
                  type: Type.STRING,
                  enum: [...SUPPORTED_PROPERTY_TYPES],
                  nullable: true,
                },
                requiredAmenities: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                preferredAmenities: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                nearStation: { type: Type.BOOLEAN, nullable: true },
                maxStationDistanceM: { type: Type.INTEGER, nullable: true },
              },
            },
            clearFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING, enum: [...PREFERENCE_KEYS] },
            },
            clarification: { type: Type.STRING, nullable: true },
          },
        },
      },
    }),
    timeoutPromise,
  ]);

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return text;
}
