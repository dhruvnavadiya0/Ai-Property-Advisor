import { describe, expect, it } from 'vitest';
import type { ListingRow } from '@/lib/db/database.types';
import { compareHomes, loanEstimate, pricePerFoot } from '@/lib/utils/property';
import { propertyPhotos } from '@/components/properties/PropertyIllustration';

const home: ListingRow = {
  id: 'a', title: 'Test', area: 'Thane', locality: 'Test', transaction_type: 'sale',
  property_type: 'apartment', bhk: 2, price_paise: 740000000, carpet_sqft: 740,
  amenities: [], distance_to_station_m: null, description: '', available: true,
  image_url: null, created_at: '', updated_at: '',
};

describe('Property details', () => {
  it('computes rates in rupees and excludes the home, unavailable and dissimilar listings', () => {
    const other = { ...home, id: 'b' };
    expect(pricePerFoot(home)).toBe(10000);
    const result = compareHomes(home, [home, other,
      {...other, id: 'c', price_paise: 888000000},
      {...other, available: false}, {...other, bhk: 1},
      {...other, area: 'Mumbai'}, {...other, property_type: 'villa'}]);
    expect(result.count).toBe(2);
    expect(result.median).toBe(11000);
    expect(result.closest[0]).toEqual(other);
    expect(compareHomes(home, [home]).median).toBeNull();
  });

  it('handles zero interest, full payment, clamping edge cases, and a fixed rate', () => {
    expect(loanEstimate(120000, 20, 0, 1)).toMatchObject({
      monthly: 8000,
      interest: 0,
      loanRepayment: 96000,
    });
    expect(loanEstimate(120000, 100, 9, 20)).toMatchObject({
      monthly: 0,
      principal: 0,
      loanRepayment: 0,
    });
    expect(Math.round(loanEstimate(7400000, 20, 8.5, 20).monthly)).toBe(51375);
    expect(loanEstimate(-500, 150, -5, 0)).toMatchObject({
      upfront: 0,
      principal: 0,
      monthly: 0,
      interest: 0,
      total: 0,
    });
  });

  it('selects four distinct photos consistently for every type', () => {
    for (const propertyType of ['apartment','villa','penthouse','studio'] as const) {
      const props = { id: home.id, propertyType, title: home.title };
      const photos = propertyPhotos(props);
      expect(new Set(photos).size).toBe(4);
      expect(propertyPhotos(props)).toEqual(photos);
    }
  });
});
