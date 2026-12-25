import { Navbar } from '@/components/ui/Navbar';
import { PropertyCardSkeleton } from '@/components/properties/PropertyCardSkeleton';

export default function BuyerLoading() {
  return (
    <div className="min-h-screen bg-cream">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-5 h-11 rounded-xl border border-stone-200 bg-white animate-pulse" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[540px] rounded-xl border border-stone-200 bg-white animate-pulse lg:col-span-4" />
          <div className="space-y-5 lg:col-span-8">
            <div className="h-44 rounded-xl border border-stone-200 bg-white animate-pulse" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <PropertyCardSkeleton key={idx} />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
