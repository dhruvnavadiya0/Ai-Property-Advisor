'use client';

import { useCallback, useEffect, useState } from 'react';
import { Home, Scale } from 'lucide-react';
import type { MessageRow } from '@/lib/db/database.types';
import type { BookingWithDetails } from '@/lib/domain/bookings';
import type { Preferences } from '@/lib/domain/preferences';
import type { RankedListing, SortOption } from '@/lib/domain/search';
import { BookingModal } from '@/components/booking/BookingModal';
import { MyVisitsPanel } from '@/components/booking/MyVisitsPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { CompareModal } from '@/components/properties/CompareModal';
import { ManualFilters } from '@/components/properties/ManualFilters';
import { PropertyCard } from '@/components/properties/PropertyCard';

interface BuyerWorkspaceProps {
  initialConversationId: string | null;
  initialPreferences: Preferences;
  initialMessages: MessageRow[];
  initialListings: RankedListing[];
  initialTotalCount: number;
  initialBookings: BookingWithDetails[];
}

function buildListingsQuery(
  prefs: Preferences,
  sortBy: SortOption,
  offset: number,
  limit = 30
): string {
  const sp = new URLSearchParams();
  if (prefs.area) sp.set('area', prefs.area);
  if (prefs.bhk != null) sp.set('bhk', String(prefs.bhk));
  if (prefs.budgetMinInr != null) sp.set('budgetMinInr', String(prefs.budgetMinInr));
  if (prefs.budgetMaxInr != null) sp.set('budgetMaxInr', String(prefs.budgetMaxInr));
  if (prefs.propertyType) sp.set('propertyType', prefs.propertyType);
  if (prefs.nearStation) sp.set('nearStation', 'true');
  for (const am of prefs.requiredAmenities ?? []) {
    sp.append('amenity', am);
  }
  sp.set('sortBy', sortBy);
  sp.set('offset', String(offset));
  sp.set('limit', String(limit));
  return `/api/listings?${sp.toString()}`;
}

export function BuyerWorkspace({
  initialConversationId,
  initialPreferences,
  initialMessages,
  initialListings,
  initialTotalCount,
  initialBookings,
}: BuyerWorkspaceProps) {
  const [conversationId, setConversationId] = useState<string | null>(
    initialConversationId
  );
  const [preferences, setPreferences] =
    useState<Preferences>(initialPreferences);
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [messages, setMessages] = useState<MessageRow[]>(initialMessages);
  const [listings, setListings] = useState<RankedListing[]>(initialListings);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount);
  const [bookings, setBookings] =
    useState<BookingWithDetails[]>(initialBookings);

  const [isSendingChat, setIsSendingChat] = useState(false);
  const [isUpdatingFilters, setIsUpdatingFilters] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [aiUnavailableMessage, setAiUnavailableMessage] = useState<
    string | null
  >(null);
  const [bookingListing, setBookingListing] = useState<RankedListing | null>(
    null
  );
  const [comparedListings, setComparedListings] = useState<RankedListing[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  // Ensure anonymous demo session cookie is initialized on first browser visit
  useEffect(() => {
    fetch('/api/session', { method: 'POST' }).catch(() => {});
  }, []);

  const refreshBookings = useCallback(async () => {
    const res = await fetch('/api/bookings');
    if (res.ok) {
      const data = await res.json();
      setBookings(data.bookings ?? []);
    }
  }, []);

  const fetchSortedListings = async (prefs: Preferences, nextSort: SortOption) => {
    const res = await fetch(buildListingsQuery(prefs, nextSort, 0, 30));
    if (res.ok) {
      const data = await res.json();
      setListings(data.listings ?? []);
      setTotalCount(data.count ?? 0);
    }
  };

  const handleFilterChange = async (next: Preferences) => {
    setPreferences(next);
    setIsUpdatingFilters(true);
    try {
      const res = await fetch('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: next }),
      });
      if (res.ok) {
        const data = await res.json();
        setConversationId(data.conversationId);
        setPreferences(data.preferences);
        if (sortBy === 'recommended') {
          setListings(data.listings);
          setTotalCount(data.totalCount ?? data.listings.length);
        } else {
          await fetchSortedListings(data.preferences, sortBy);
        }
      }
    } finally {
      setIsUpdatingFilters(false);
    }
  };

  const handleSortChange = async (nextSort: SortOption) => {
    setSortBy(nextSort);
    setIsUpdatingFilters(true);
    try {
      await fetchSortedListings(preferences, nextSort);
    } finally {
      setIsUpdatingFilters(false);
    }
  };

  const handleLoadMore = async () => {
    if (isLoadingMore || listings.length >= totalCount) return;
    setIsLoadingMore(true);
    try {
      const res = await fetch(
        buildListingsQuery(preferences, sortBy, listings.length, 30)
      );
      if (res.ok) {
        const data = await res.json();
        const nextBatch = (data.listings ?? []) as RankedListing[];
        setListings((prev) => {
          const seen = new Set(prev.map((l) => l.id));
          return [...prev, ...nextBatch.filter((l) => !seen.has(l.id))];
        });
      }
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleToggleCompare = (listing: RankedListing) => {
    setComparedListings((prev) => {
      const exists = prev.some((item) => item.id === listing.id);
      if (exists) return prev.filter((item) => item.id !== listing.id);
      if (prev.length >= 3) return [...prev.slice(1), listing];
      return [...prev, listing];
    });
  };

  const handleSendMessage = async (text: string) => {
    setIsSendingChat(true);
    setAiUnavailableMessage(null);

    const optimisticUserMsg: MessageRow = {
      id: `temp-${Date.now()}`,
      session_id: 'pending',
      conversation_id: conversationId ?? 'pending',
      role: 'user',
      content: text,
      metadata: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();

      if (res.status === 503) {
        setAiUnavailableMessage(
          data.error?.message ??
            'AI assistant is offline. Use the manual filters to search.'
        );
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
        return;
      }

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            session_id: 'pending',
            conversation_id: conversationId ?? 'pending',
            role: 'assistant',
            content: data.error?.message ?? 'Something went wrong.',
            metadata: null,
            created_at: new Date().toISOString(),
          },
        ]);
        return;
      }

      setConversationId(data.conversationId);
      setPreferences(data.preferences);
      setListings(data.listings);
      setTotalCount(data.totalCount ?? data.listings.length);
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          session_id: 'pending',
          conversation_id: data.conversationId,
          role: 'assistant',
          content: data.reply,
          metadata: null,
          created_at: new Date().toISOString(),
        },
      ]);
    } catch {
      setAiUnavailableMessage(
        'Network error reaching AI assistant. Manual filters remain active.'
      );
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
    } finally {
      setIsSendingChat(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-600">
        <span>
          <strong className="text-stone-900">Demonstration workspace:</strong>{' '}
          Fictional Oakline Realty properties stored in PostgreSQL. No login
          required.
        </span>
        <span className="font-medium text-forest-800">
          {totalCount} matching {totalCount === 1 ? 'home' : 'homes'}
          {totalCount > listings.length
            ? ` (showing ${listings.length})`
            : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <ChatPanel
            messages={messages}
            isSending={isSendingChat}
            aiUnavailableMessage={aiUnavailableMessage}
            onSendMessage={handleSendMessage}
          />
        </div>

        <div className="space-y-5 lg:col-span-8">
          <ManualFilters
            preferences={preferences}
            sortBy={sortBy}
            onChange={handleFilterChange}
            onSortChange={handleSortChange}
            onReset={() => handleFilterChange({})}
            disabled={isUpdatingFilters}
          />

          {listings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
              <Home className="mx-auto h-8 w-8 text-stone-400" />
              <h3 className="mt-3 text-sm font-semibold text-stone-900">
                No exact matches found
              </h3>
              <p className="mt-1 text-xs text-stone-500">
                We do not relax your hard constraints or invent alternatives.
                Try increasing your budget or clearing a filter.
              </p>
              <button
                type="button"
                onClick={() => handleFilterChange({})}
                className="mt-4 rounded-lg bg-forest-700 px-4 py-2 text-xs font-semibold text-white hover:bg-forest-800"
              >
                Reset all filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {listings.map((listing) => (
                  <PropertyCard
                    key={listing.id}
                    listing={listing}
                    onBookClick={(l) => setBookingListing(l)}
                    isCompared={comparedListings.some((c) => c.id === listing.id)}
                    onToggleCompare={handleToggleCompare}
                  />
                ))}
              </div>

              {listings.length < totalCount && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    disabled={isLoadingMore}
                    onClick={handleLoadMore}
                    className="rounded-lg border border-stone-200 bg-white px-5 py-2.5 text-xs font-semibold text-stone-700 shadow-sm transition hover:bg-stone-50 disabled:opacity-50"
                  >
                    {isLoadingMore
                      ? 'Loading more…'
                      : `Load 30 more (${totalCount - listings.length} remaining)`}
                  </button>
                </div>
              )}
            </>
          )}

          <MyVisitsPanel bookings={bookings} />
        </div>
      </div>

      {comparedListings.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-stone-200 bg-white px-4 py-2.5 shadow-lg">
          <Scale className="h-4 w-4 text-forest-700" />
          <span className="text-xs font-medium text-stone-700">
            {comparedListings.length} of 3 selected to compare
          </span>
          <button
            type="button"
            disabled={comparedListings.length < 2}
            onClick={() => setCompareModalOpen(true)}
            className="rounded-full bg-forest-700 px-3 py-1 text-xs font-semibold text-white hover:bg-forest-800 disabled:opacity-50"
          >
            Compare
          </button>
          <button
            type="button"
            onClick={() => setComparedListings([])}
            className="text-xs text-stone-500 hover:text-stone-800"
          >
            Clear
          </button>
        </div>
      )}

      {compareModalOpen && (
        <CompareModal
          listings={comparedListings}
          onClose={() => setCompareModalOpen(false)}
          onBookClick={(l) => setBookingListing(l)}
        />
      )}

      {bookingListing && (
        <BookingModal
          listing={bookingListing}
          conversationId={conversationId}
          onClose={() => setBookingListing(null)}
          onBooked={() => {
            refreshBookings();
          }}
        />
      )}
    </div>
  );
}
