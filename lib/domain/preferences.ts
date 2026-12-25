import { z } from 'zod';
import type { PropertyType } from '@/lib/db/database.types';

export const SUPPORTED_AREAS = ['Thane', 'Mumbai', 'Mulund', 'Dombivli', 'Navi Mumbai'] as const;
export type SupportedArea = (typeof SUPPORTED_AREAS)[number];

export const SUPPORTED_PROPERTY_TYPES: readonly PropertyType[] = [
  'apartment',
  'villa',
  'penthouse',
  'studio',
] as const;

export const SUPPORTED_AMENITIES = [
  'parking',
  'lift',
  'gym',
  'balcony',
  'security',
  'garden',
  'pool',
  'clubhouse',
  'power_backup',
] as const;
export type SupportedAmenity = (typeof SUPPORTED_AMENITIES)[number];

export const NEAR_STATION_THRESHOLD_M = 1000;

export const PreferencesSchema = z
  .object({
    area: z.enum(SUPPORTED_AREAS).nullable().optional(),
    bhk: z.number().int().min(1).max(6).nullable().optional(),
    budgetMinInr: z.number().int().min(100_000).max(500_000_000).nullable().optional(),
    budgetMaxInr: z.number().int().min(100_000).max(500_000_000).nullable().optional(),
    propertyType: z.enum(['apartment', 'villa', 'penthouse', 'studio']).nullable().optional(),
    requiredAmenities: z.array(z.enum(SUPPORTED_AMENITIES)).max(9).optional(),
    preferredAmenities: z.array(z.enum(SUPPORTED_AMENITIES)).max(9).optional(),
    nearStation: z.boolean().nullable().optional(),
    maxStationDistanceM: z.number().int().min(100).max(10_000).nullable().optional(),
  })
  .refine(
    (p) =>
      p.budgetMinInr == null ||
      p.budgetMaxInr == null ||
      p.budgetMinInr <= p.budgetMaxInr,
    { message: 'Minimum budget cannot exceed maximum budget.' }
  );

export type Preferences = z.infer<typeof PreferencesSchema>;

export const PREFERENCE_KEYS = [
  'area',
  'bhk',
  'budgetMinInr',
  'budgetMaxInr',
  'propertyType',
  'requiredAmenities',
  'preferredAmenities',
  'nearStation',
  'maxStationDistanceM',
] as const;
export type PreferenceKey = (typeof PREFERENCE_KEYS)[number];

const AREA_ALIASES: Record<string, SupportedArea> = {
  thane: 'Thane',
  'thane west': 'Thane',
  'thane east': 'Thane',
  mumbai: 'Mumbai',
  bandra: 'Mumbai',
  'bandra west': 'Mumbai',
  'bandra east': 'Mumbai',
  andheri: 'Mumbai',
  'andheri west': 'Mumbai',
  'andheri east': 'Mumbai',
  powai: 'Mumbai',
  worli: 'Mumbai',
  dadar: 'Mumbai',
  goregaon: 'Mumbai',
  malad: 'Mumbai',
  kandivali: 'Mumbai',
  borivali: 'Mumbai',
  juhu: 'Mumbai',
  chembur: 'Mumbai',
  kurla: 'Mumbai',
  'lower parel': 'Mumbai',
  bkc: 'Mumbai',
  santacruz: 'Mumbai',
  wadala: 'Mumbai',
  ghatkopar: 'Mumbai',
  vikhroli: 'Mumbai',
  kanjurmarg: 'Mumbai',
  mulund: 'Mulund',
  'mulund west': 'Mulund',
  'mulund east': 'Mulund',
  dombivli: 'Dombivli',
  'dombivli east': 'Dombivli',
  'dombivli west': 'Dombivli',
  'navi mumbai': 'Navi Mumbai',
  navimumbai: 'Navi Mumbai',
  vashi: 'Navi Mumbai',
  kharghar: 'Navi Mumbai',
  seawoods: 'Navi Mumbai',
  airoli: 'Navi Mumbai',
  ulwe: 'Navi Mumbai',
  panvel: 'Navi Mumbai',
};

const AMENITY_ALIASES: Record<string, SupportedAmenity> = {
  parking: 'parking',
  'car parking': 'parking',
  'covered parking': 'parking',
  lift: 'lift',
  elevator: 'lift',
  gym: 'gym',
  fitness: 'gym',
  balcony: 'balcony',
  security: 'security',
  garden: 'garden',
  park: 'garden',
  pool: 'pool',
  'swimming pool': 'pool',
  clubhouse: 'clubhouse',
  club: 'clubhouse',
  power_backup: 'power_backup',
  'power backup': 'power_backup',
  backup: 'power_backup',
};

export function normalizeArea(raw: string | null | undefined): SupportedArea | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return AREA_ALIASES[key] ?? null;
}

export function normalizeAmenity(raw: string): SupportedAmenity | null {
  const key = raw.trim().toLowerCase().replaceAll('-', '_');
  return AMENITY_ALIASES[key] ?? null;
}

export function inrToPaise(inr: number): number {
  if (!Number.isFinite(inr) || inr <= 0) {
    throw new Error('INR amount must be a positive finite number.');
  }
  return Math.round(inr) * 100;
}

export function paiseToInr(paise: number): number {
  return Math.round(paise / 100);
}

export function formatInrFromPaise(paise: number): string {
  const inr = paiseToInr(paise);
  return formatInr(inr);
}

export function formatInr(inr: number): string {
  if (inr >= 10_000_000) {
    const crores = inr / 10_000_000;
    const formatted = Number.isInteger(crores)
      ? crores.toFixed(0)
      : crores.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
    return `₹${formatted} crore`;
  }
  if (inr >= 100_000) {
    const lakhs = inr / 100_000;
    const formatted = Number.isInteger(lakhs)
      ? lakhs.toFixed(0)
      : lakhs.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
    return `₹${formatted} lakh`;
  }
  return `₹${inr.toLocaleString('en-IN')}`;
}

/**
 * Deterministically parses an Indian currency expression into integer INR.
 * Supports: lakh, lakhs, L, crore, crores, Cr, and formatted rupee values (>= ₹1,00,000).
 */
export function parseIndianCurrencyAmount(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(',', '').replaceAll('₹', '').trim();
  const unitMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|l)$/i);
  if (unitMatch) {
    const num = Number(unitMatch[1]);
    if (!Number.isFinite(num) || num <= 0) return null;
    const unit = unitMatch[2].toLowerCase();
    const multiplier = unit.startsWith('c') ? 10_000_000 : 100_000;
    const inr = Math.round(num * multiplier);
    return inr >= 100_000 && inr <= 500_000_000 ? inr : null;
  }

  const plainRupeeMatch = cleaned.match(/^(?:rs\.?|inr)?\s*(\d{6,9})$/i);
  if (plainRupeeMatch) {
    const inr = Number(plainRupeeMatch[1]);
    return inr >= 100_000 && inr <= 500_000_000 ? inr : null;
  }

  return null;
}

/**
 * Extracts explicit budget and hard-station constraints from user text as a
 * deterministic safety net so explicit updates always override prior values.
 */
export function extractDeterministicConstraints(userMessage: string): Partial<Preferences> {
  const updates: Partial<Preferences> = {};
  const text = userMessage.trim();

  const amountPattern =
    '(?:₹|rs\\.?|inr)?\\s*(?:\\d+(?:\\.\\d+)?\\s*(?:crores?|cr|lakhs?|l)|\\d{1,3}(?:,\\d{2,3})+|\\d{6,9})';

  const rangeRegex = new RegExp(
    `between\\s+(${amountPattern})\\s+and\\s+(${amountPattern})`,
    'i'
  );
  const rangeMatch = text.match(rangeRegex);
  if (rangeMatch) {
    const minVal = parseIndianCurrencyAmount(rangeMatch[1]);
    const maxVal = parseIndianCurrencyAmount(rangeMatch[2]);
    if (minVal && maxVal && minVal <= maxVal) {
      updates.budgetMinInr = minVal;
      updates.budgetMaxInr = maxVal;
    }
  } else {
    const maxRegex = new RegExp(
      `(?:under|below|up\\s*to|upto|max(?:imum)?|within|increase\\s+(?:my\\s+)?budget\\s+to|decrease\\s+(?:my\\s+)?budget\\s+to|raise\\s+budget\\s+to|reduce\\s+budget\\s+to|budget\\s+(?:is|of|to))\\s+(${amountPattern})`,
      'i'
    );
    const maxMatch = text.match(maxRegex);
    if (maxMatch) {
      const val = parseIndianCurrencyAmount(maxMatch[1]);
      if (val) updates.budgetMaxInr = val;
    }

    const minRegex = new RegExp(
      `(?:above|over|min(?:imum)?|at\\s*least|starting\\s+(?:at|from))\\s+(${amountPattern})`,
      'i'
    );
    const minMatch = text.match(minRegex);
    if (minMatch) {
      const val = parseIndianCurrencyAmount(minMatch[1]);
      if (val) updates.budgetMinInr = val;
    }
  }

  // Hard station distance: e.g. "within 1 km of station", "under 800m from station"
  const hardStationMatch = text.match(
    /(?:within|under|less than|max(?:imum)?)\s+(\d+(?:\.\d+)?)\s*(km|m)\s+(?:of|from)\s+(?:a\s+|the\s+)?(?:railway\s+)?station/i
  );
  if (hardStationMatch) {
    const num = Number(hardStationMatch[1]);
    const unit = hardStationMatch[2].toLowerCase();
    const meters = Math.round(unit === 'km' ? num * 1000 : num);
    if (meters >= 100 && meters <= 10_000) {
      updates.maxStationDistanceM = meters;
    }
  }

  return updates;
}

/**
 * Merges preference updates into current state.
 * - `undefined` or `null` in `updates` means "not specified -> retain existing value".
 * - Fields are ONLY removed when listed in `clearFields`.
 */
export function mergePreferences(
  current: Preferences,
  updates: Partial<Preferences>,
  clearFields: PreferenceKey[] = []
): Preferences {
  const next: Preferences = { ...current };

  for (const field of clearFields) {
    delete next[field];
  }

  if (updates.area != null) next.area = updates.area;
  if (updates.bhk != null) next.bhk = updates.bhk;
  if (updates.budgetMinInr != null) next.budgetMinInr = updates.budgetMinInr;
  if (updates.budgetMaxInr != null) next.budgetMaxInr = updates.budgetMaxInr;
  if (updates.propertyType != null) next.propertyType = updates.propertyType;
  if (updates.nearStation != null) next.nearStation = updates.nearStation;
  if (updates.maxStationDistanceM != null) {
    next.maxStationDistanceM = updates.maxStationDistanceM;
  }

  if (updates.requiredAmenities && updates.requiredAmenities.length > 0) {
    next.requiredAmenities = Array.from(new Set(updates.requiredAmenities));
  }
  if (updates.preferredAmenities && updates.preferredAmenities.length > 0) {
    next.preferredAmenities = Array.from(new Set(updates.preferredAmenities));
  }

  for (const key of PREFERENCE_KEYS) {
    if (next[key] === null || (Array.isArray(next[key]) && next[key]!.length === 0)) {
      delete next[key];
    }
  }

  return PreferencesSchema.parse(next);
}

export function sanitizePreferences(raw: unknown): Preferences {
  const parsed = PreferencesSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : {};
}
