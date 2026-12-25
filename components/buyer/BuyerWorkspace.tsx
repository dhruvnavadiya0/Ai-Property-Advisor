'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Home, Scale } from 'lucide-react';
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
import { PropertyCardSkeleton } from '@/components/properties/PropertyCardSkeleton';

const PAGE_SIZE = 30;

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
  limit = PAGE_SIZE
): string {
  const sp = new URLSearchParams();
  if (prefs.area) sp.set('area', prefs.area);
  if (prefs.bhk != null) sp.set('bhk', String(prefs.bhk));
  if (prefs.budgetMinInr != null) sp.set('budgetMinInr', String(prefs.budgetMinInr));
  if (prefs.budgetMaxInr != null) sp.set('budgetMaxInr', String(prefs.budgetMaxInr));
  if (prefs.propertyType) sp.set('propertyType', prefs.propertyType);
  if (prefs.nearStation) sp.set('nearStation', 'true');
  if (prefs.maxStationDistanceM != null) {
    sp.set('maxStationDistanceM', String(prefs.maxStationDistanceM));
  }
  for (const am of prefs.requiredAmenities ?? []) {
    sp.append('amenity', am);
  }
  sp.set('sortBy', sortBy);
  sp.set('offset', String(offset));
  sp.set('limit', String(limit));
  return `/api/listings?${sp.toString()}`;
}

function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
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
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [messages, setMessages] = useState<MessageRow[]>(initialMessages);
  const [listings, setListings] = useState<RankedListing[]>(initialListings);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount);
  const [bookings, setBookings] =
    useState<BookingWithDetails[]>(initialBookings);

  const [isSendingChat, setIsSendingChat] = useState(false);
  const [isLoadingListings, setIsLoadingListings] = useState(false);
  const [aiUnavailableMessage, setAiUnavailableMessage] = useState<
    string | null
  >(null);
  const [bookingListing, setBookingListing] = useState<RankedListing | null>(
    null
  );
  const [comparedListings, setComparedListings] = useState<RankedListing[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const requestSeqRef = useRef(0);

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

  const fetchListingsPage = async (
    prefs: Preferences,
    nextSort: SortOption,
    page: number,
    seq: number
  ) => {
    const offset = (page - 1) * PAGE_SIZE;
    const res = await fetch(buildListingsQuery(prefs, nextSort, offset, PAGE_SIZE));
    if (seq !== requestSeqRef.current) return;
    if (res.ok) {
      const data = await res.json();
      if (seq !== requestSeqRef.current) return;
      setListings(data.listings ?? []);
      setTotalCount(data.count ?? 0);
      setCurrentPage(page);
    }
  };

  const handleFilterChange = async (next: Preferences) => {
    const seq = ++requestSeqRef.current;
    setPreferences(next);
    setCurrentPage(1);
    setIsLoadingListings(true);
    try {
      const res = await fetch('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: next }),
      });
      if (seq !== requestSeqRef.current) return;
      if (res.ok) {
        const data = await res.json();
        if (seq !== requestSeqRef.current) return;
        setConversationId(data.conversationId);
        setPreferences(data.preferences);
        if (sortBy === 'recommended') {
          setListings(data.listings);
          setTotalCount(data.totalCount ?? data.listings.length);
        } else {
          await fetchListingsPage(data.preferences, sortBy, 1, seq);
        }
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoadingListings(false);
      }
    }
  };

  const handleSortChange = async (nextSort: SortOption) => {
    const seq = ++requestSeqRef.current;
    setSortBy(nextSort);
    setIsLoadingListings(true);
    try {
      await fetchListingsPage(preferences, nextSort, 1, seq);
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoadingListings(false);
      }
    }
  };

  const handlePageChange = async (nextPage: number) => {
    if (isLoadingListings || nextPage === currentPage) return;
    const seq = ++requestSeqRef.current;
    setIsLoadingListings(true);
    try {
      await fetchListingsPage(preferences, sortBy, nextPage, seq);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoadingListings(false);
      }
    }
  };

  const handleNewConversation = async () => {
    const seq = ++requestSeqRef.current;
    setIsLoadingListings(true);
    setAiUnavailableMessage(null);
    try {
      const res = await fetch('/api/conversations/reset', { method: 'POST' });
      if (seq !== requestSeqRef.current) return;
      if (res.ok) {
        const data = await res.json();
        if (seq !== requestSeqRef.current) return;
        setConversationId(null);
        setPreferences({});
        setSortBy('recommended');
        setCurrentPage(1);
        setMessages([]);
        setListings(data.listings ?? []);
        setTotalCount(data.totalCount ?? 0);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoadingListings(false);
      }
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
    const seq = ++requestSeqRef.current;
    setIsSendingChat(true);
    setIsLoadingListings(true);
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
      if (seq !== requestSeqRef.current) return;

      if (res.status === 503 || res.status === 429) {
        setAiUnavailableMessage(
          data.error?.message ??
            (res.status === 429
              ? 'Too many requests right now. Please wait a moment or use manual filters.'
              : 'AI assistant is offline. Use the manual filters to search.')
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
      setCurrentPage(1);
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
      if (seq === requestSeqRef.current) {
        setIsLoadingListings(false);
      }
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(totalCount, currentPage * PAGE_SIZE);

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
          {totalCount > PAGE_SIZE
            ? ` (showing ${startItem}–${endItem} • Page ${currentPage} of ${totalPages})`
            : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <ChatPanel
            messages={messages}
            isSending={isSendingChat}
            hasActiveFilters={Object.keys(preferences).length > 0}
            aiUnavailableMessage={aiUnavailableMessage}
            onSendMessage={handleSendMessage}
            onNewConversation={handleNewConversation}
          />
        </div>

        <div className="space-y-5 lg:col-span-8">
          <ManualFilters
            preferences={preferences}
            sortBy={sortBy}
            onChange={handleFilterChange}
            onSortChange={handleSortChange}
            onReset={() => handleFilterChange({})}
            disabled={isLoadingListings}
          />

          {isLoadingListings ? (
            <div
              aria-label="Loading properties"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <PropertyCardSkeleton key={idx} />
              ))}
            </div>
          ) : listings.length === 0 ? (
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

              {totalPages > 1 && (
                <nav
                  aria-label="Property pages"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm"
                >
                  <span className="text-xs text-stone-600">
                    Showing <strong className="text-stone-900">{startItem}–{endItem}</strong> of{' '}
                    <strong className="text-stone-900">{totalCount}</strong> properties
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={currentPage <= 1 || isLoadingListings}
                      onClick={() => handlePageChange(currentPage - 1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Prev</span>
                    </button>

                    {getPageNumbers(currentPage, totalPages).map((item, idx) =>
                      item === 'ellipsis' ? (
                        <span
                          key={`el-${idx}`}
                          className="px-1.5 text-xs text-stone-400"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          disabled={isLoadingListings}
                          onClick={() => handlePageChange(item)}
                          aria-current={item === currentPage ? 'page' : undefined}
                          className={`min-w-[30px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                            item === currentPage
                              ? 'bg-forest-700 text-white'
                              : 'border border-stone-200 text-stone-700 hover:bg-stone-50'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      disabled={currentPage >= totalPages || isLoadingListings}
                      onClick={() => handlePageChange(currentPage + 1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </nav>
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
