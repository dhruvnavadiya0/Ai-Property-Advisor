import { describe, expect, it } from 'vitest';
import {
  extractDeterministicConstraints,
  formatInr,
  formatInrFromPaise,
  inrToPaise,
  mergePreferences,
  normalizeAmenity,
  normalizeArea,
  parseIndianCurrencyAmount,
  PreferencesSchema,
} from '@/lib/domain/preferences';
import {
  AiExtractionSchema,
  buildDeterministicAssistantReply,
} from '@/lib/ai/schemas';
import { checkRateLimit } from '@/lib/http/rate-limit';

describe('Domain preferences & Indian currency conversion', () => {
  it('converts INR to exact integer paise without floating-point drift', () => {
    expect(inrToPaise(9_500_000)).toBe(950_000_000);
    expect(inrToPaise(12_000_000)).toBe(1_200_000_000);
    expect(inrToPaise(14_500_000)).toBe(1_450_000_000);
  });

  it('parses Indian currency expressions accurately', () => {
    expect(parseIndianCurrencyAmount('95 lakh')).toBe(9_500_000);
    expect(parseIndianCurrencyAmount('95 lakhs')).toBe(9_500_000);
    expect(parseIndianCurrencyAmount('95 L')).toBe(9_500_000);
    expect(parseIndianCurrencyAmount('1.2 crore')).toBe(12_000_000);
    expect(parseIndianCurrencyAmount('1.4 crores')).toBe(14_000_000);
    expect(parseIndianCurrencyAmount('1.4 Cr')).toBe(14_000_000);
    expect(parseIndianCurrencyAmount('₹1,20,00,000')).toBe(12_000_000);
    expect(parseIndianCurrencyAmount('50')).toBeNull();
  });

  it('extracts budget increases, decreases, ranges, and hard station distance', () => {
    expect(
      extractDeterministicConstraints('I need a 2 BHK in Thane under 1.2 crore with parking.')
    ).toEqual({ budgetMaxInr: 12_000_000 });

    expect(
      extractDeterministicConstraints('Prefer near station, increase budget to 1.4 crore.')
    ).toEqual({ budgetMaxInr: 14_000_000 });

    expect(
      extractDeterministicConstraints('decrease budget to 95 lakhs')
    ).toEqual({ budgetMaxInr: 9_500_000 });

    expect(
      extractDeterministicConstraints('between 80 L and 1.2 Cr')
    ).toEqual({ budgetMinInr: 8_000_000, budgetMaxInr: 12_000_000 });

    expect(
      extractDeterministicConstraints('within 1 km of a station')
    ).toEqual({ maxStationDistanceM: 1000 });
  });

  it('formats paise & INR into readable Indian lakh/crore labels', () => {
    expect(formatInrFromPaise(950_000_000)).toBe('₹95 lakh');
    expect(formatInrFromPaise(1_100_000_000)).toBe('₹1.1 crore');
    expect(formatInrFromPaise(1_180_000_000)).toBe('₹1.18 crore');
    expect(formatInr(10_000_000)).toBe('₹1 crore');
  });

  it('normalizes supported areas and rejects unknown locations', () => {
    expect(normalizeArea('thane west')).toBe('Thane');
    expect(normalizeArea('Bandra')).toBe('Mumbai');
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

  it('retains prior criteria on partial/null updates and clears only requested fields', () => {
    const initial = {
      area: 'Thane' as const,
      bhk: 2,
      budgetMaxInr: 12_000_000,
      requiredAmenities: ['parking' as const],
    };

    // Simulate LLM emitting null/empty array for unmentioned fields
    const refined = mergePreferences(initial, {
      area: null,
      bhk: null,
      budgetMaxInr: 14_000_000,
      requiredAmenities: [],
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

  it('enforces sliding-window rate limits', () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});
