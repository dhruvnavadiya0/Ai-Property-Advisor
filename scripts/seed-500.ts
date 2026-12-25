import 'dotenv/config';
import { config as loadDotenv } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import type { PropertyType } from '../lib/db/database.types';
import { SUPPORTED_AMENITIES } from '../lib/domain/preferences';

loadDotenv({ path: '.env.local', override: false });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
}

const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PREFIXES = [
  'Aurelia', 'Belvedere', 'Crestwood', 'Dahlia', 'Emerald', 'Fernwood',
  'Grandview', 'Horizon', 'Ivory', 'Jasmine', 'Kensington', 'Lantana',
  'Magnolia', 'Nectar', 'Orchid', 'Pinnacle', 'Quest', 'Regency',
  'Saffron', 'Tranquil', 'Uptown', 'Verdant', 'Wisteria', 'Zenith',
  'Amber', 'Breeze', 'Cobalt', 'Dewdrop', 'Estrella', 'Flora',
  'Solitaire', 'Monarch', 'Verve', 'Serene', 'Summit', 'Harbour',
];

const SUFFIXES = [
  'Heights', 'Residences', 'Towers', 'Enclave', 'Gardens',
  'Terraces', 'Court', 'Vista', 'Palms', 'Pavilion',
  'Crest', 'Manor', 'Greens', 'Suites', 'Arcade', 'Square',
];

const MUMBAI_LOCALITIES = [
  'Bandra West, Pali Hill',
  'Andheri West, Lokhandwala',
  'Powai, Hiranandani Gardens',
  'Worli, Sea Face',
  'Dadar West, Shivaji Park',
  'Goregaon East, Film City Road',
  'Malad West, Mindspace',
  'Chembur, Diamond Garden',
  'Juhu, Tara Road',
  'Lower Parel, Senapati Bapat Marg',
  'Santacruz West, Linking Road',
  'Kandivali East, Thakur Village',
  'Borivali West, IC Colony',
  'Wadala East, Bhakti Park',
  'Ghatkopar East, Pant Nagar',
  'Kurla West, BKC Annex',
  'Vikhroli West, LBS Marg',
  'Kanjurmarg East, Station Road',
];

const NAVI_MUMBAI_LOCALITIES = [
  'Vashi, Sector 17',
  'Kharghar, Sector 20',
  'Seawoods, Palm Beach Road',
  'Nerul, Sector 19A',
  'Airoli, Sector 8',
  'Ulwe, Sector 9',
  'Panvel, New Panvel East',
  'CBD Belapur, Sector 15',
  'Sanpada, Palm Beach',
  'Kopar Khairane, Sector 11',
  'Ghansoli, Sector 6',
  'Kamothe, Sector 21',
];

const THANE_LOCALITIES = [
  'Ghodbunder Road, Kasarvadavali',
  'Hiranandani Estate, Patlipada',
  'Pokhran Road No. 2, Thane West',
  'Kolshet Road, Thane West',
  'Majiwada Junction, Thane West',
  'Naupada, Thane West',
  'Panchpakhadi, Thane West',
  'Vasant Vihar, Thane West',
  'Wagle Estate, Thane West',
  'Manpada, Thane West',
];

const MULUND_LOCALITIES = [
  'Mulund West, LBS Marg',
  'Mulund East, Neelam Nagar',
  'Mulund West, Yogi Hills',
  'Mulund West, Tambe Nagar',
  'Mulund East, Gavanpada',
];

const DOMBIVLI_LOCALITIES = [
  'Dombivli East, Phadke Road',
  'Dombivli East, Palava Phase',
  'Dombivli West, Shastri Nagar',
  'Dombivli West, Vishnu Nagar',
  'Dombivli East, Kalyan-Shil Road',
];

// Deterministic PRNG (Mulberry32) so every property gets an independent,
// well-distributed set of amenities even within the same region/BHK.
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomAmenitiesForListing(seed: number): string[] {
  const rng = createRng(seed * 7919 + 104729);
  const pool = [...SUPPORTED_AMENITIES];
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const count = 3 + Math.floor(rng() * 5); // 3 to 7 independent amenities
  return pool.slice(0, count);
}

function makeUuid(prefix: '50000000' | '60000000', index: number): string {
  const hex = index.toString(16).padStart(12, '0');
  return `${prefix}-0000-4000-8000-${hex}`;
}

function pick<T>(arr: readonly T[], idx: number): T {
  return arr[idx % arr.length];
}

function buildBatch(
  uuidPrefix: '50000000' | '60000000',
  seedOffset: number,
  quotas: Array<{
    area: 'Mumbai' | 'Navi Mumbai' | 'Thane' | 'Mulund' | 'Dombivli';
    count: number;
    localities: string[];
    minLakh: number;
    maxLakh: number;
  }>
) {
  const rows: Array<{
    id: string;
    title: string;
    area: string;
    locality: string;
    transaction_type: 'sale';
    property_type: PropertyType;
    bhk: number;
    price_paise: number;
    carpet_sqft: number;
    amenities: string[];
    distance_to_station_m: number | null;
    description: string;
    available: boolean;
    image_url: string;
  }> = [];

  let globalIdx = 1;

  for (const q of quotas) {
    for (let i = 0; i < q.count; i += 1) {
      const seed = seedOffset + globalIdx;
      const rng = createRng(seed * 3571);

      const bhkChoices = [1, 2, 2, 3, 3, 4];
      const bhk = bhkChoices[Math.floor(rng() * bhkChoices.length)];

      let propertyType: PropertyType = 'apartment';
      const typeRoll = rng();
      if (bhk === 1 && typeRoll < 0.25) propertyType = 'studio';
      else if (bhk === 4 && typeRoll < 0.35) propertyType = 'penthouse';
      else if (bhk >= 3 && typeRoll < 0.22 && q.area !== 'Mumbai') propertyType = 'villa';

      let amenities = randomAmenitiesForListing(seed);

      const bhkFactor = (bhk - 1) / 3; // 0..1
      const span = q.maxLakh - q.minLakh;
      let priceLakh = Math.round(
        q.minLakh + span * (0.15 + 0.65 * bhkFactor + 0.2 * rng())
      );
      if (propertyType === 'penthouse') priceLakh += 45;
      if (propertyType === 'villa') priceLakh += 30;

      // Preserve exact Phase 1 benchmark: Maple Court, Cedar Heights, Oak Vista
      // remain the only 3 available Thane 2 BHK <= ₹1.20 Cr with parking
      if (q.area === 'Thane' && bhk === 2 && priceLakh <= 120) {
        if (i % 2 === 0) {
          priceLakh = 124 + Math.floor(rng() * 55);
        } else {
          amenities = amenities.filter((a) => a !== 'parking');
          if (amenities.length < 2) amenities.push('lift', 'security');
        }
      }

      const carpetSqft = 430 + (bhk - 1) * 265 + Math.floor(rng() * 220);
      const distanceM = 280 + Math.floor(rng() * 3100);
      const available = rng() > 0.04; // ~96% available
      const locality = pick(q.localities, i + Math.floor(rng() * 10));
      const title = `${pick(PREFIXES, seed)} ${pick(SUFFIXES, seed + i)} ${seed}`;
      const photoNum = String(((seed - 1) % 24) + 1).padStart(2, '0');

      rows.push({
        id: makeUuid(uuidPrefix, globalIdx),
        title,
        area: q.area,
        locality,
        transaction_type: 'sale',
        property_type: propertyType,
        bhk,
        price_paise: Math.round(priceLakh * 100_000) * 100,
        carpet_sqft: carpetSqft,
        amenities,
        distance_to_station_m: distanceM,
        description: `Fictional Oakline Realty ${bhk} BHK ${propertyType} in ${locality} (${q.area}) offering ${carpetSqft} sq.ft carpet area with ${amenities.slice(0, 3).join(', ')}.`,
        available,
        image_url: `/images/listings/photo-${photoNum}.svg`,
      });

      globalIdx += 1;
    }
  }

  return rows;
}

async function upsertInBatches(rows: ReturnType<typeof buildBatch>, label: string) {
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    const { error } = await admin
      .from('listings')
      .upsert(batch, { onConflict: 'id' });
    if (error) {
      throw new Error(`${label} batch ${i} failed: ${error.message}`);
    }
  }
  console.log(`Upserted ${rows.length} listings (${label})`);
}

async function run() {
  // Re-generate batch 1 (500 listings) with truly randomized per-listing amenities
  const batch1 = buildBatch('50000000', 0, [
    { area: 'Mumbai', count: 200, localities: MUMBAI_LOCALITIES, minLakh: 95, maxLakh: 420 },
    { area: 'Navi Mumbai', count: 160, localities: NAVI_MUMBAI_LOCALITIES, minLakh: 52, maxLakh: 260 },
    { area: 'Thane', count: 140, localities: THANE_LOCALITIES, minLakh: 65, maxLakh: 240 },
  ]);

  // Add batch 2 (500 MORE listings across all 5 regions for wide search coverage)
  const batch2 = buildBatch('60000000', 500, [
    { area: 'Mumbai', count: 200, localities: MUMBAI_LOCALITIES, minLakh: 85, maxLakh: 480 },
    { area: 'Navi Mumbai', count: 140, localities: NAVI_MUMBAI_LOCALITIES, minLakh: 48, maxLakh: 280 },
    { area: 'Thane', count: 100, localities: THANE_LOCALITIES, minLakh: 60, maxLakh: 250 },
    { area: 'Mulund', count: 30, localities: MULUND_LOCALITIES, minLakh: 72, maxLakh: 310 },
    { area: 'Dombivli', count: 30, localities: DOMBIVLI_LOCALITIES, minLakh: 40, maxLakh: 155 },
  ]);

  await upsertInBatches(batch1, 'Batch 1 (randomized amenities)');
  await upsertInBatches(batch2, 'Batch 2 (+500 wider range)');

  // Seed rolling 14-day IST visit slots for all new listings
  const { data: slotsAdded, error: slotErr } = await admin.rpc(
    'seed_rolling_visit_slots',
    { p_days_ahead: 14 }
  );
  if (slotErr) {
    throw new Error(`Slot seeding failed: ${slotErr.message}`);
  }

  const { count: totalCount } = await admin
    .from('listings')
    .select('*', { count: 'exact', head: true });

  console.log(
    `Done! Total listings in database: ${totalCount} | New visit slots generated: ${slotsAdded}`
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
