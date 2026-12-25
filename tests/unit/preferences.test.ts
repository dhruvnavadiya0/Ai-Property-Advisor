import { describe, expect, it } from 'vitest';
import {
  formatInr,
  formatInrFromPaise,
  inrToPaise,
  mergePreferences,
  normalizeAmenity,
  normalizeArea,
  PreferencesSchema,
} from '@/lib/domain/preferences';
import {
  AiExtractionSchema,
  buildDeterministicAssistantReply,
} from '@/lib/ai/schemas';

describe('Domain preferences & Indian currency conversion', () => {
  it('converts INR to exact integer paise without floating-point drift', () => {
    expect(inrToPaise(9_500_000)).toBe(950_000_000); // ₹95 lakh
    expect(inrToPaise(12_000_000)).toBe(1_200_000_000); // ₹1.2 crore
    expect(inrToPaise(14_500_000)).toBe(1_450_000_000); // ₹1.45 crore
  });

  it('formats paise & INR into readable Indian lakh/crore labels', () => {
    expect(formatInrFromPaise(950_000_000)).toBe('₹95 lakh');
    expect(formatInrFromPaise(1_100_000_000)).toBe('₹1.1 crore');
    expect(formatInrFromPaise(1_180_000_000)).toBe('₹1.18 crore');
    expect(formatInr(10_000_000)).toBe('₹1 crore');
  });

  it('normalizes supported areas and rejects unknown locations', () => {
    expect(normalizeArea('thane west')).toBe('Thane');
    expect(normalizeArea('Mulund')).toBe('Mulund');
    expect(normalizeArea('Vashi')).toBe('Navi Mumbai');
    expect(normalizeArea('Pune')).toBeNull();
  });

  it('normalizes amenity aliases', () => {
    expect(normalizeAmenity('car parking')).toBe('parking');
    expect(normalizeAmenity('elevator')).toBe('lift');
    expect(normalizeAmenity('swimming pool')).toBe('pool');
    expect(normalizeAmenity('helipad')).toBeNull();
  });

  it('retains prior criteria on partial updates and clears requested fields', () => {
    const initial = {
      area: 'Thane' as const,
      bhk: 2,
      budgetMaxInr: 12_000_000,
      requiredAmenities: ['parking' as const],
    };

    const refined = mergePreferences(initial, {
      budgetMaxInr: 14_000_000,
      nearStation: true,
    });

    expect(refined).toEqual({
      area: 'Thane',
      bhk: 2,
      budgetMaxInr: 14_000_000,
      requiredAmenities: ['parking'],
      nearStation: true,
    });

    const cleared = mergePreferences(refined, {}, ['requiredAmenities']);
    expect(cleared.requiredAmenities).toBeUndefined();
    expect(cleared.area).toBe('Thane');
  });

  it('rejects min budget greater than max budget', () => {
    const res = PreferencesSchema.safeParse({
      budgetMinInr: 15_000_000,
      budgetMaxInr: 10_000_000,
    });
    expect(res.success).toBe(false);
  });

  it('validates AI extraction schema and builds deterministic replies', () => {
    const parsed = AiExtractionSchema.parse({
      intent: 'search',
      updates: { area: 'Thane', bhk: 2, budgetMaxInr: 12_000_000 },
      clearFields: [],
      clarification: null,
    });
    expect(parsed.intent).toBe('search');

    const reply = buildDeterministicAssistantReply({
      intent: 'search',
      preferences: { area: 'Thane', bhk: 2, budgetMaxInr: 12_000_000 },
      listings: [],
      clarification: null,
    });
    expect(reply).toContain('0 available');
  });
});
