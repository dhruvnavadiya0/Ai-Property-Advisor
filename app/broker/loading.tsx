import { Navbar } from '@/components/ui/Navbar';

export default function BrokerLoading() {
  return (
    <div className="min-h-screen bg-cream">
      <Navbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="h-28 rounded-2xl bg-forest-700/80 animate-pulse" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl border border-stone-200 bg-white animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-72 rounded-xl border border-stone-200 bg-white animate-pulse lg:col-span-7" />
          <div className="h-72 rounded-xl border border-stone-200 bg-white animate-pulse lg:col-span-5" />
        </div>
        <div className="h-80 rounded-xl border border-stone-200 bg-white animate-pulse" />
      </main>
    </div>
  );
}
