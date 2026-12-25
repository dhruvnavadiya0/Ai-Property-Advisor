import { z } from 'zod';
import {
  formatInr,
  formatInrFromPaise,
  PREFERENCE_KEYS,
  type Preferences,
} from '@/lib/domain/preferences';
import type { RankedListing } from '@/lib/domain/search';

export const ALLOWED_INTENTS = [
  'search',
  'refine',
  'reset',
  'explain',
  'book_request',
  'unsupported',
  'clarify',
] as const;

export type AllowedIntent = (typeof ALLOWED_INTENTS)[number];

export const AiUpdatesSchema = z.object({
  area: z.string().nullable().optional(),
  bhk: z.number().int().min(1).max(6).nullable().optional(),
  budgetMinInr: z.number().int().min(100_000).max(500_000_000).nullable().optional(),
  budgetMaxInr: z.number().int().min(100_000).max(500_000_000).nullable().optional(),
  propertyType: z.enum(['apartment', 'villa', 'penthouse', 'studio']).nullable().optional(),
  requiredAmenities: z.array(z.string()).max(9).optional(),
  preferredAmenities: z.array(z.string()).max(9).optional(),
  nearStation: z.boolean().nullable().optional(),
  maxStationDistanceM: z.number().int().min(100).max(10_000).nullable().optional(),
});

export const AiExtractionSchema = z.object({
  intent: z.enum(ALLOWED_INTENTS),
  updates: AiUpdatesSchema.default({}),
  clearFields: z.array(z.enum(PREFERENCE_KEYS)).default([]),
  clarification: z.string().max(300).nullable().default(null),
});

export type AiExtraction = z.infer<typeof AiExtractionSchema>;

export function buildDeterministicAssistantReply(params: {
  intent: AllowedIntent;
  preferences: Preferences;
  listings: RankedListing[];
  clarification: string | null;
}): string {
  const { intent, preferences, listings, clarification } = params;

  if (intent === 'clarify' && clarification) {
    return clarification;
  }

  if (intent === 'unsupported') {
    return (
      clarification ??
      'I can help you search Oakline Realty demo listings in Mumbai, Thane, Mulund, Dombivli, and Navi Mumbai by budget, BHK, property type, and amenities. To book a visit, open any property card and confirm an available slot.'
    );
  }

  if (intent === 'book_request') {
    if (listings.length === 0) {
      return 'No matching properties are currently selected. Adjust your filters or search criteria first, then open a property card to select a future visit slot and confirm.';
    }
    return `To reserve a site visit, select one of the ${listings.length} matching properties below (such as ${listings[0].title}), choose an upcoming IST slot, and click Confirm Visit.`;
  }

  if (intent === 'reset') {
    return `Cleared all search filters. Showing all ${listings.length} available Oakline Realty demo properties.`;
  }

  const parts: string[] = [];
  if (preferences.bhk) parts.push(`${preferences.bhk} BHK`);
  if (preferences.propertyType) parts.push(preferences.propertyType);
  else parts.push('home' + (listings.length === 1 ? '' : 's'));

  if (preferences.area) parts.push(`in ${preferences.area}`);
  if (preferences.budgetMinInr != null && preferences.budgetMaxInr != null) {
    parts.push(
      `between ${formatInr(preferences.budgetMinInr)} and ${formatInr(preferences.budgetMaxInr)}`
    );
  } else if (preferences.budgetMaxInr != null) {
    parts.push(`up to ${formatInr(preferences.budgetMaxInr)}`);
  } else if (preferences.budgetMinInr != null) {
    parts.push(`from ${formatInr(preferences.budgetMinInr)}`);
  }
  if (preferences.requiredAmenities && preferences.requiredAmenities.length > 0) {
    parts.push(`with ${preferences.requiredAmenities.join(', ')}`);
  }
  if (preferences.maxStationDistanceM != null) {
    parts.push(`within ${preferences.maxStationDistanceM}m of a station`);
  }
  if (preferences.nearStation) {
    parts.push('prioritizing proximity to station');
  }

  const criteriaSummary = parts.join(' ');

  if (listings.length === 0) {
    return `I found 0 available ${criteriaSummary}. Try increasing your budget or clearing a filter using the controls.`;
  }

  const topSummary = listings
    .slice(0, 3)
    .map((l) => `${l.title} (${formatInrFromPaise(l.price_paise)})`)
    .join(', ');

  return `I found ${listings.length} available ${criteriaSummary}: ${topSummary}${listings.length > 3 ? ', and more' : ''}.`;
}
