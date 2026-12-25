'use client';

import Link from 'next/link';
import { CalendarCheck, Check, MapPin, Maximize2, Scale, TrainFront } from 'lucide-react';
import type { RankedListing } from '@/lib/domain/search';
import {
  formatAmenityLabel,
  formatPaiseClient,
} from '@/lib/utils/format';
import { PropertyIllustration } from './PropertyIllustration';

interface PropertyCardProps {
  listing: RankedListing;
  onBookClick: (listing: RankedListing) => void;
  isCompared?: boolean;
  onToggleCompare?: (listing: RankedListing) => void;
}

export function PropertyCard({
  listing,
  onBookClick,
  isCompared = false,
  onToggleCompare,
}: PropertyCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm transition hover:border-forest-600/40 hover:shadow-md">
      <div className="relative">
        <PropertyIllustration
          id={listing.id}
          propertyType={listing.property_type}
          imageUrl={listing.image_url}
          title={listing.title}
          className="h-44 w-full object-cover"
        />
        <div className="absolute left-3 top-3 rounded-md bg-white/95 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-forest-800 shadow-sm">
          {listing.bhk} BHK • {listing.property_type}
        </div>
        {onToggleCompare && (
          <button
            type="button"
            onClick={() => onToggleCompare(listing)}
            aria-label={
              isCompared
                ? `Remove ${listing.title} from comparison`
                : `Compare ${listing.title}`
            }
            className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold shadow-sm transition ${
              isCompared
                ? 'bg-forest-700 text-white'
                : 'bg-white/95 text-stone-700 hover:bg-white'
            }`}
          >
            {isCompared ? (
              <Check className="h-3 w-3" />
            ) : (
              <Scale className="h-3 w-3" />
            )}
            <span>{isCompared ? 'Selected' : 'Compare'}</span>
          </button>
        )}
        <div className="absolute bottom-3 right-3 rounded-lg bg-forest-700 px-3 py-1.5 text-sm font-bold text-white shadow">
          {formatPaiseClient(listing.price_paise)}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-stone-900">
              {listing.title}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-600">
              <MapPin className="h-3.5 w-3.5 text-forest-600" />
              <span>
                {listing.locality} ({listing.area})
              </span>
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-stone-600">
          <span className="inline-flex items-center gap-1">
            <Maximize2 className="h-3.5 w-3.5 text-stone-400" />
            {listing.carpet_sqft} sq.ft carpet
          </span>
          {listing.distance_to_station_m !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                listing.nearStationMatch
                  ? 'bg-forest-50 font-medium text-forest-800'
                  : 'text-stone-600'
              }`}
            >
              <TrainFront className="h-3.5 w-3.5" />
              {listing.distance_to_station_m}m to station
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {listing.amenities.slice(0, 4).map((amenity) => (
            <span
              key={amenity}
              className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700"
            >
              {formatAmenityLabel(amenity)}
            </span>
          ))}
          {listing.amenities.length > 4 && (
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500">
              +{listing.amenities.length - 4} more
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-4">
          <Link
            href={`/properties/${listing.id}`}
            className="flex-1 rounded-lg border border-stone-200 px-3 py-2 text-center text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
          >
            View Details
          </Link>
          <button
            type="button"
            onClick={() => onBookClick(listing)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-forest-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-forest-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            <span>Book Visit</span>
          </button>
        </div>
      </div>
    </article>
  );
}
