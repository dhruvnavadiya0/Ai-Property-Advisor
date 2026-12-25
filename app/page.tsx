import { Navbar } from '@/components/ui/Navbar';
import { BuyerWorkspace } from '@/components/buyer/BuyerWorkspace';
import { getBookingsForSession } from '@/lib/domain/bookings';
import { getCurrentConversation } from '@/lib/domain/conversations';
import { searchListingsWithCount } from '@/lib/domain/search';
import { getActiveSessionFromCookie } from '@/lib/session/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getActiveSessionFromCookie();

  const [convState, bookings] = session
    ? await Promise.all([
        getCurrentConversation(session.sessionId),
        getBookingsForSession(session.sessionId),
      ])
    : [
        { conversationId: null, preferences: {}, messages: [] },
        [],
      ];

  const { listings, totalCount } = await searchListingsWithCount(
    convState.preferences
  );

  return (
    <div className="min-h-screen bg-cream">
      <Navbar />
      <main>
        <BuyerWorkspace
          initialConversationId={convState.conversationId}
          initialPreferences={convState.preferences}
          initialMessages={convState.messages}
          initialListings={listings}
          initialTotalCount={totalCount}
          initialBookings={bookings}
        />
      </main>
    </div>
  );
}
