'use client';

import { ArrowUpDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  SUPPORTED_AMENITIES,
  SUPPORTED_AREAS,
  SUPPORTED_PROPERTY_TYPES,
  type Preferences,
  type SupportedAmenity,
} from '@/lib/domain/preferences';
import type { SortOption } from '@/lib/domain/search';
import { formatAmenityLabel, formatInrClient } from '@/lib/utils/format';

interface ManualFiltersProps {
  preferences: Preferences;
  sortBy: SortOption;
  onChange: (next: Preferences) => void;
  onSortChange: (sort: SortOption) => void;
  onReset: () => void;
  disabled?: boolean;
}

const BUDGET_MIN_OPTIONS = [
  { label: 'Any min budget', value: '' },
  { label: 'From ₹40 L', value: 4_000_000 },
  { label: 'From ₹60 L', value: 6_000_000 },
  { label: 'From ₹80 L', value: 8_000_000 },
  { label: 'From ₹1 Cr', value: 10_000_000 },
  { label: 'From ₹1.5 Cr', value: 15_000_000 },
  { label: 'From ₹2 Cr', value: 20_000_000 },
];

const BUDGET_MAX_OPTIONS = [
  { label: 'Any max budget', value: '' },
  { label: 'Up to ₹60 L', value: 6_000_000 },
  { label: 'Up to ₹80 L', value: 8_000_000 },
  { label: 'Up to ₹1 Cr', value: 10_000_000 },
  { label: 'Up to ₹1.2 Cr', value: 12_000_000 },
  { label: 'Up to ₹1.4 Cr', value: 14_000_000 },
  { label: 'Up to ₹1.6 Cr', value: 16_000_000 },
  { label: 'Up to ₹2 Cr', value: 20_000_000 },
  { label: 'Up to ₹3 Cr', value: 30_000_000 },
  { label: 'Up to ₹5 Cr', value: 50_000_000 },
];

export function ManualFilters({
  preferences,
  sortBy,
  onChange,
  onSortChange,
  onReset,
  disabled = false,
}: ManualFiltersProps) {
  const activeChips: { key: string; label: string; onClear: () => void }[] = [];

  if (preferences.area) {
    activeChips.push({
      key: 'area',
      label: `Area: ${preferences.area}`,
      onClear: () => onChange({ ...preferences, area: undefined }),
    });
  }
  if (preferences.bhk) {
    activeChips.push({
      key: 'bhk',
      label: `${preferences.bhk} BHK`,
      onClear: () => onChange({ ...preferences, bhk: undefined }),
    });
  }
  if (preferences.budgetMinInr) {
    activeChips.push({
      key: 'budgetMin',
      label: `From ${formatInrClient(preferences.budgetMinInr)}`,
      onClear: () => onChange({ ...preferences, budgetMinInr: undefined }),
    });
  }
  if (preferences.budgetMaxInr) {
    activeChips.push({
      key: 'budgetMax',
      label: `Up to ${formatInrClient(preferences.budgetMaxInr)}`,
      onClear: () => onChange({ ...preferences, budgetMaxInr: undefined }),
    });
  }
  if (preferences.propertyType) {
    activeChips.push({
      key: 'propertyType',
      label: formatAmenityLabel(preferences.propertyType),
      onClear: () => onChange({ ...preferences, propertyType: undefined }),
    });
  }
  if (preferences.maxStationDistanceM != null) {
    activeChips.push({
      key: 'maxStationDistanceM',
      label: `Within ${preferences.maxStationDistanceM}m of station`,
      onClear: () => onChange({ ...preferences, maxStationDistanceM: undefined }),
    });
  }
  if (preferences.nearStation) {
    activeChips.push({
      key: 'nearStation',
      label: 'Near Station (≤ 1 km)',
      onClear: () => onChange({ ...preferences, nearStation: undefined }),
    });
  }
  for (const am of preferences.requiredAmenities ?? []) {
    activeChips.push({
      key: `am-${am}`,
      label: `Must have: ${formatAmenityLabel(am)}`,
      onClear: () => {
        const remaining = (preferences.requiredAmenities ?? []).filter(
          (item) => item !== am
        );
        onChange({
          ...preferences,
          requiredAmenities: remaining.length > 0 ? remaining : undefined,
        });
      },
    });
  }

  const toggleAmenity = (amenity: SupportedAmenity) => {
    const current = new Set(preferences.requiredAmenities ?? []);
    if (current.has(amenity)) {
      current.delete(amenity);
    } else {
      current.add(amenity);
    }
    const nextArr = Array.from(current);
    onChange({
      ...preferences,
      requiredAmenities: nextArr.length > 0 ? nextArr : undefined,
    });
  };

  return (
    <section
      aria-label="Property filters"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
          <SlidersHorizontal className="h-4 w-4 text-forest-700" />
          <span>Filters</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-stone-600">
            <ArrowUpDown className="h-3.5 w-3.5 text-stone-400" />
            <select
              aria-label="Sort listings"
              disabled={disabled}
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-700 focus:border-forest-600 focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="nearest_station">Nearest to Station</option>
              <option value="largest_area">Largest Carpet Area</option>
            </select>
          </label>

          {activeChips.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset all</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600">
            Area
          </span>
          <select
            aria-label="Filter by area"
            disabled={disabled}
            value={preferences.area ?? ''}
            onChange={(e) =>
              onChange({
                ...preferences,
                area: e.target.value
                  ? (e.target.value as Preferences['area'])
                  : undefined,
              })
            }
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 focus:border-forest-600 focus:outline-none"
          >
            <option value="">All areas</option>
            {SUPPORTED_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600">
            Bedrooms
          </span>
          <select
            aria-label="Filter by BHK"
            disabled={disabled}
            value={preferences.bhk ?? ''}
            onChange={(e) =>
              onChange({
                ...preferences,
                bhk: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 focus:border-forest-600 focus:outline-none"
          >
            <option value="">Any BHK</option>
            {[1, 2, 3, 4].map((b) => (
              <option key={b} value={b}>
                {b} BHK
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600">
            Min Budget
          </span>
          <select
            aria-label="Filter by min budget"
            disabled={disabled}
            value={preferences.budgetMinInr ?? ''}
            onChange={(e) => {
              const nextMin = e.target.value ? Number(e.target.value) : undefined;
              const nextMax =
                nextMin && preferences.budgetMaxInr && nextMin > preferences.budgetMaxInr
                  ? undefined
                  : preferences.budgetMaxInr;
              onChange({
                ...preferences,
                budgetMinInr: nextMin,
                budgetMaxInr: nextMax,
              });
            }}
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 focus:border-forest-600 focus:outline-none"
          >
            {BUDGET_MIN_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600">
            Max Budget
          </span>
          <select
            aria-label="Filter by max budget"
            disabled={disabled}
            value={preferences.budgetMaxInr ?? ''}
            onChange={(e) => {
              const nextMax = e.target.value ? Number(e.target.value) : undefined;
              const nextMin =
                nextMax && preferences.budgetMinInr && preferences.budgetMinInr > nextMax
                  ? undefined
                  : preferences.budgetMinInr;
              onChange({
                ...preferences,
                budgetMinInr: nextMin,
                budgetMaxInr: nextMax,
              });
            }}
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 focus:border-forest-600 focus:outline-none"
          >
            {BUDGET_MAX_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-600">
            Property Type
          </span>
          <select
            aria-label="Filter by property type"
            disabled={disabled}
            value={preferences.propertyType ?? ''}
            onChange={(e) =>
              onChange({
                ...preferences,
                propertyType: e.target.value
                  ? (e.target.value as Preferences['propertyType'])
                  : undefined,
              })
            }
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 focus:border-forest-600 focus:outline-none"
          >
            <option value="">Any type</option>
            {SUPPORTED_PROPERTY_TYPES.map((pt) => (
              <option key={pt} value={pt}>
                {formatAmenityLabel(pt)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onChange({
              ...preferences,
              nearStation: preferences.nearStation ? undefined : true,
            })
          }
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            preferences.nearStation
              ? 'bg-forest-700 text-white'
              : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
          }`}
        >
          Prefer near station
        </button>

        {SUPPORTED_AMENITIES.map((am) => {
          const active = (preferences.requiredAmenities ?? []).includes(am);
          return (
            <button
              key={am}
              type="button"
              disabled={disabled}
              onClick={() => toggleAmenity(am)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'bg-forest-700 text-white'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              {formatAmenityLabel(am)}
            </button>
          );
        })}
      </div>

      {activeChips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-stone-100 pt-3">
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-medium text-forest-800"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                aria-label={`Remove ${chip.label}`}
                onClick={chip.onClear}
                className="rounded-full p-0.5 hover:bg-forest-100"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
