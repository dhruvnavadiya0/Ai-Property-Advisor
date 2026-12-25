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

export function mergePreferences(
  current: Preferences,
  updates: Partial<Preferences>,
  clearFields: PreferenceKey[] = []
): Preferences {
  const next: Preferences = { ...current };

  for (const field of clearFields) {
    delete next[field];
  }

  if (updates.area !== undefined) next.area = updates.area;
  if (updates.bhk !== undefined) next.bhk = updates.bhk;
  if (updates.budgetMinInr !== undefined) next.budgetMinInr = updates.budgetMinInr;
  if (updates.budgetMaxInr !== undefined) next.budgetMaxInr = updates.budgetMaxInr;
  if (updates.propertyType !== undefined) next.propertyType = updates.propertyType;
  if (updates.nearStation !== undefined) next.nearStation = updates.nearStation;

  if (updates.requiredAmenities !== undefined) {
    next.requiredAmenities = Array.from(new Set(updates.requiredAmenities));
  }
  if (updates.preferredAmenities !== undefined) {
    next.preferredAmenities = Array.from(new Set(updates.preferredAmenities));
  }

  // Clean nullish values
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
