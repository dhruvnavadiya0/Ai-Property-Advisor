'use client';

import { X } from 'lucide-react';
import type { RankedListing } from '@/lib/domain/search';
import { formatAmenityLabel, formatPaiseClient } from '@/lib/utils/format';

export function CompareModal({
  listings,
  onClose,
  onBookClick,
}: {
  listings: RankedListing[];
  onClose: () => void;
  onBookClick: (listing: RankedListing) => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-stone-100 pb-3">
          <h2
            id="compare-modal-title"
            className="text-lg font-bold text-stone-900"
          >
            Side-by-Side Property Comparison ({listings.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2 pr-4 font-semibold text-stone-500">Feature</th>
                {listings.map((l) => (
                  <th key={l.id} className="py-2 pr-4 font-bold text-stone-900">
                    {l.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-stone-500">Price</td>
                {listings.map((l) => (
                  <td key={l.id} className="py-2.5 pr-4 font-bold text-forest-700">
                    {formatPaiseClient(l.price_paise)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-stone-500">Area &amp; Locality</td>
                {listings.map((l) => (
                  <td key={l.id} className="py-2.5 pr-4 text-stone-700">
                    {l.locality} ({l.area})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-stone-500">Configuration</td>
                {listings.map((l) => (
                  <td key={l.id} className="py-2.5 pr-4 text-stone-700">
                    {l.bhk} BHK • {formatAmenityLabel(l.property_type)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-stone-500">Carpet Area</td>
                {listings.map((l) => (
                  <td key={l.id} className="py-2.5 pr-4 text-stone-700">
                    {l.carpet_sqft} sq.ft
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-stone-500">Station Distance</td>
                {listings.map((l) => (
                  <td key={l.id} className="py-2.5 pr-4 text-stone-700">
                    {l.distance_to_station_m !== null
                      ? `${l.distance_to_station_m}m`
                      : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-stone-500">Facilities</td>
                {listings.map((l) => (
                  <td key={l.id} className="py-2.5 pr-4 text-stone-700">
                    {l.amenities.map(formatAmenityLabel).join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4" />
                {listings.map((l) => (
                  <td key={l.id} className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onBookClick(l);
                      }}
                      className="rounded-lg bg-forest-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
                    >
                      Book Visit
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
