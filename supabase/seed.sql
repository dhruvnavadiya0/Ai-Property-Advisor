-- Fictional brokerage: Oakline Realty
-- 26 fictional listings across Thane, Mulund, Dombivli, and Navi Mumbai.
-- Safe to re-run (idempotent via deterministic UUIDs).

insert into public.listings (
  id, title, area, locality, transaction_type, property_type, bhk,
  price_paise, carpet_sqft, amenities, distance_to_station_m,
  description, available, image_url
) values
-- ==================== THANE (8 listings) ====================
(
  '10000000-0000-4000-8000-000000000001',
  'Maple Court',
  'Thane',
  'Naupada, Thane West',
  'sale',
  'apartment',
  2,
  950000000, -- ₹95 lakh
  745,
  array['parking', 'lift', 'security', 'power_backup'],
  650,
  'Bright 2 BHK apartment in a quiet Naupada lane with covered stilt parking, elevator access, and a 7-minute walk to Thane station.',
  true,
  '/images/listings/maple-court.svg'
),
(
  '10000000-0000-4000-8000-000000000002',
  'Cedar Heights',
  'Thane',
  'Panchpakhadi, Thane West',
  'sale',
  'apartment',
  2,
  1100000000, -- ₹1.10 crore
  810,
  array['parking', 'lift', 'gym', 'balcony', 'security'],
  850,
  'Well-ventilated 2 BHK residence in Panchpakhadi featuring a wide sit-out balcony, dedicated parking bay, and resident fitness studio.',
  true,
  '/images/listings/cedar-heights.svg'
),
(
  '10000000-0000-4000-8000-000000000003',
  'Oak Vista',
  'Thane',
  'Majiwada, Thane West',
  'sale',
  'apartment',
  2,
  1180000000, -- ₹1.18 crore
  860,
  array['parking', 'lift', 'balcony', 'clubhouse', 'garden'],
  1450,
  'Corner 2 BHK home overlooking landscaped podium gardens in Majiwada with covered parking and clubhouse access.',
  true,
  '/images/listings/oak-vista.svg'
),
(
  '10000000-0000-4000-8000-000000000004',
  'Riverstone',
  'Thane',
  'Hiranandani Estate, Thane West',
  'sale',
  'apartment',
  3,
  1450000000, -- ₹1.45 crore
  1120,
  array['parking', 'lift', 'gym', 'clubhouse', 'pool', 'security'],
  2600,
  'Spacious 3 BHK family home in a gated enclave with dual covered parking, swimming pool, and full clubhouse facilities.',
  true,
  '/images/listings/riverstone.svg'
),
(
  '10000000-0000-4000-8000-000000000005',
  'Birchwood Terraces',
  'Thane',
  'Vasant Vihar, Thane West',
  'sale',
  'apartment',
  2,
  1280000000, -- ₹1.28 crore (above ₹1.2 Cr, within ₹1.4 Cr)
  890,
  array['parking', 'lift', 'gym', 'balcony', 'garden'],
  920,
  'Contemporary 2 BHK in Vasant Vihar with hill-facing balcony, covered parking, and quick connectivity to Thane West transit.',
  true,
  '/images/listings/birchwood-terraces.svg'
),
(
  '10000000-0000-4000-8000-000000000006',
  'Linden Residency',
  'Thane',
  'Kopri, Thane East',
  'sale',
  'apartment',
  2,
  1050000000, -- ₹1.05 crore (no parking, for filter testing)
  760,
  array['lift', 'security', 'power_backup'],
  420,
  'Compact 2 BHK steps from Thane East station; ideal for commuters who do not require dedicated vehicle parking.',
  true,
  '/images/listings/linden-residency.svg'
),
(
  '10000000-0000-4000-8000-000000000007',
  'Willow Crest',
  'Thane',
  'Charai, Thane West',
  'sale',
  'apartment',
  2,
  980000000, -- ₹98 lakh (unavailable row for testing)
  730,
  array['parking', 'lift', 'security'],
  580,
  'Fictional placeholder listing currently marked unavailable to verify inventory availability filters.',
  false,
  '/images/listings/willow-crest.svg'
),
(
  '10000000-0000-4000-8000-000000000008',
  'Pinehurst Studio',
  'Thane',
  'Gokhale Road, Thane West',
  'sale',
  'apartment',
  1,
  720000000, -- ₹72 lakh
  485,
  array['parking', 'lift', 'security'],
  450,
  'Efficient 1 BHK starter home near Gokhale Road with two-wheeler/compact car parking and 24x7 security.',
  true,
  '/images/listings/pinehurst-studio.svg'
),

-- ==================== MULUND (6 listings) ====================
(
  '20000000-0000-4000-8000-000000000001',
  'Elmwood Park',
  'Mulund',
  'Mulund West, LBS Marg',
  'sale',
  'apartment',
  2,
  1350000000, -- ₹1.35 crore
  780,
  array['parking', 'lift', 'gym', 'security'],
  750,
  '2 BHK apartment off LBS Marg with covered parking, modular kitchen layout, and easy access to Mulund station.',
  true,
  '/images/listings/elmwood-park.svg'
),
(
  '20000000-0000-4000-8000-000000000002',
  'cypress Greens',
  'Mulund',
  'Mulund East, Neelam Nagar',
  'sale',
  'apartment',
  2,
  1220000000, -- ₹1.22 crore
  740,
  array['parking', 'lift', 'balcony', 'garden'],
  620,
  'Peaceful 2 BHK in Neelam Nagar featuring a sunlit balcony, podium garden, and reserved parking.',
  true,
  '/images/listings/cypress-greens.svg'
),
(
  '20000000-0000-4000-8000-000000000003',
  'Alder Crown',
  'Mulund',
  'Mulund West, Yogi Hills',
  'sale',
  'apartment',
  3,
  1850000000, -- ₹1.85 crore
  1080,
  array['parking', 'lift', 'gym', 'pool', 'clubhouse', 'balcony'],
  1500,
  '3 BHK hillside apartment near Yogi Hills with panoramic green views, pool, clubhouse, and dual parking.',
  true,
  '/images/listings/alder-crown.svg'
),
(
  '20000000-0000-4000-8000-000000000004',
  'Rowan Suites',
  'Mulund',
  'Mulund West, Nahur Border',
  'sale',
  'studio',
  1,
  790000000, -- ₹79 lakh
  460,
  array['lift', 'security', 'power_backup'],
  520,
  'Smart 1 BHK/studio residence near Nahur-Mulund corridor suited for young professionals.',
  true,
  '/images/listings/rowan-suites.svg'
),
(
  '20000000-0000-4000-8000-000000000005',
  'Sycamore Enclave',
  'Mulund',
  'Mulund West, Tambe Nagar',
  'sale',
  'penthouse',
  4,
  2950000000, -- ₹2.95 crore
  1650,
  array['parking', 'lift', 'gym', 'pool', 'clubhouse', 'balcony', 'security'],
  880,
  'Top-floor 4 BHK penthouse with private terrace deck, two covered parking bays, and full lifestyle amenities.',
  true,
  '/images/listings/sycamore-enclave.svg'
),
(
  '20000000-0000-4000-8000-000000000006',
  'Hazelwood Court',
  'Mulund',
  'Mulund East, Gavanpada',
  'sale',
  'apartment',
  2,
  1150000000, -- ₹1.15 crore
  710,
  array['parking', 'lift', 'security'],
  700,
  '2 BHK home in Gavanpada with covered parking and calm residential surroundings.',
  true,
  '/images/listings/hazelwood-court.svg'
),

-- ==================== DOMBIVLI (6 listings) ====================
(
  '30000000-0000-4000-8000-000000000001',
  'Juniper Meadows',
  'Dombivli',
  'Dombivli East, Phadke Road',
  'sale',
  'apartment',
  2,
  680000000, -- ₹68 lakh
  690,
  array['parking', 'lift', 'security', 'power_backup'],
  500,
  '2 BHK apartment in central Dombivli East with covered parking and a short walk to the railway station.',
  true,
  '/images/listings/juniper-meadows.svg'
),
(
  '30000000-0000-4000-8000-000000000002',
  'Acacia Greens',
  'Dombivli',
  'Dombivli East, Palava Phase',
  'sale',
  'apartment',
  2,
  740000000, -- ₹74 lakh
  740,
  array['parking', 'lift', 'gym', 'garden', 'clubhouse', 'pool'],
  2800,
  'Township 2 BHK with landscaped gardens, swimming pool, clubhouse, and dedicated parking.',
  true,
  '/images/listings/acacia-greens.svg'
),
(
  '30000000-0000-4000-8000-000000000003',
  'Teakwood Homes',
  'Dombivli',
  'Dombivli West, Shastri Nagar',
  'sale',
  'apartment',
  1,
  460000000, -- ₹46 lakh
  470,
  array['lift', 'security', 'power_backup'],
  600,
  'Value-priced 1 BHK in Shastri Nagar with elevator and 24-hour water and power backup.',
  true,
  '/images/listings/teakwood-homes.svg'
),
(
  '30000000-0000-4000-8000-000000000004',
  'Banyan Courtyard',
  'Dombivli',
  'Dombivli East, Thakurli Border',
  'sale',
  'apartment',
  3,
  960000000, -- ₹96 lakh
  980,
  array['parking', 'lift', 'balcony', 'garden', 'security'],
  950,
  'Spacious 3 BHK apartment with twin balconies, stilt parking, and landscaped courtyard.',
  true,
  '/images/listings/banyan-courtyard.svg'
),
(
  '30000000-0000-4000-8000-000000000005',
  'Chestnut Villa',
  'Dombivli',
  'Dombivli East, Kalyan-Shil Road',
  'sale',
  'villa',
  3,
  1380000000, -- ₹1.38 crore
  1420,
  array['parking', 'garden', 'balcony', 'clubhouse', 'security'],
  3200,
  'Row villa with private front yard, covered garage parking, and gated township security.',
  true,
  '/images/listings/chestnut-villa.svg'
),
(
  '30000000-0000-4000-8000-000000000006',
  'Olive Arcade',
  'Dombivli',
  'Dombivli West, Vishnu Nagar',
  'sale',
  'apartment',
  2,
  620000000, -- ₹62 lakh
  650,
  array['parking', 'lift', 'balcony'],
  480,
  '2 BHK home in Vishnu Nagar with balcony and covered parking within walking distance of the station.',
  true,
  '/images/listings/olive-arcade.svg'
),

-- ==================== NAVI MUMBAI (6 listings) ====================
(
  '40000000-0000-4000-8000-000000000001',
  'Harborview Crest',
  'Navi Mumbai',
  'Vashi, Sector 17',
  'sale',
  'apartment',
  2,
  1480000000, -- ₹1.48 crore
  840,
  array['parking', 'lift', 'gym', 'security', 'balcony'],
  700,
  'Prime 2 BHK in Vashi Sector 17 with covered parking, fitness centre, and quick access to Vashi station.',
  true,
  '/images/listings/harborview-crest.svg'
),
(
  '40000000-0000-4000-8000-000000000002',
  'Palm Grove',
  'Navi Mumbai',
  'Kharghar, Sector 12',
  'sale',
  'apartment',
  2,
  1020000000, -- ₹1.02 crore
  790,
  array['parking', 'lift', 'garden', 'clubhouse', 'balcony'],
  820,
  'Airy 2 BHK in Kharghar Sector 12 close to Central Park, with covered parking and clubhouse.',
  true,
  '/images/listings/palm-grove.svg'
),
(
  '40000000-0000-4000-8000-000000000003',
  'Seabreeze Manor',
  'Navi Mumbai',
  'Seawoods, Nerul',
  'sale',
  'apartment',
  3,
  1920000000, -- ₹1.92 crore
  1180,
  array['parking', 'lift', 'gym', 'pool', 'clubhouse', 'balcony', 'security'],
  550,
  '3 BHK residence near Seawoods station and promenade with pool, gym, and two parking spaces.',
  true,
  '/images/listings/seabreeze-manor.svg'
),
(
  '40000000-0000-4000-8000-000000000004',
  'Coral Springs',
  'Navi Mumbai',
  'Airoli, Sector 20',
  'sale',
  'apartment',
  1,
  690000000, -- ₹69 lakh
  490,
  array['parking', 'lift', 'security'],
  680,
  '1 BHK apartment in Airoli Sector 20 convenient for IT park commuters, with dedicated parking.',
  true,
  '/images/listings/coral-springs.svg'
),
(
  '40000000-0000-4000-8000-000000000005',
  'Bayfront Villas',
  'Navi Mumbai',
  'Ulwe, Sector 19',
  'sale',
  'villa',
  4,
  2450000000, -- ₹2.45 crore
  1780,
  array['parking', 'garden', 'balcony', 'clubhouse', 'pool', 'security'],
  1100,
  '4 BHK gated villa in Ulwe with private garden, dual covered parking, and clubhouse access.',
  true,
  '/images/listings/bayfront-villas.svg'
),
(
  '40000000-0000-4000-8000-000000000006',
  'Mangrove Heights',
  'Navi Mumbai',
  'Panvel, New Panvel East',
  'sale',
  'apartment',
  2,
  840000000, -- ₹84 lakh
  750,
  array['parking', 'lift', 'gym', 'garden'],
  900,
  '2 BHK home in New Panvel East with covered parking, landscaped garden, and gym.',
  true,
  '/images/listings/mangrove-heights.svg'
)
on conflict (id) do nothing;

-- Fix capitalization of Cypress Greens if inserted
update public.listings
set title = 'Cypress Greens'
where id = '20000000-0000-4000-8000-000000000002' and title <> 'Cypress Greens';

-- Seed rolling future visit slots for the next 14 days in Asia/Kolkata
select public.seed_rolling_visit_slots(14);
