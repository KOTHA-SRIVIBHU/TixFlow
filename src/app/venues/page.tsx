'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function VenuesPage() {
  const [venues, setVenues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const u = localStorage.getItem('user');
    if (u) setUser(JSON.parse(u));

    fetch('/api/venues')
      .then(r => r.json())
      .then(data => {
        setVenues(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen relative bg-slate-950">
      <div className="hero-glow opacity-30"></div>

      <nav className="glass sticky top-0 z-50 px-6 py-4 flex justify-between items-center border-b border-slate-800">
        <Link href="/" className="font-bold text-xl tracking-tight">Tix<span className="text-blue-500">Flow</span></Link>
        <div className="flex gap-4 items-center">
          <Link href="/events" className="text-sm text-slate-300 hover:text-white transition-colors">Events</Link>
          {user ? (
            <Link href="/dashboard" className="text-sm bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-full transition-colors">Dashboard</Link>
          ) : (
            <Link href="/login" className="text-sm text-slate-300 hover:text-white transition-colors">Log In</Link>
          )}
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-12 relative z-10">
        <div className="mb-10">
          <h1 className="text-4xl font-bold mb-2">Partner Venues</h1>
          <p className="text-slate-400">World-class venues hosting unforgettable events.</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : venues.length === 0 ? (
          <div className="glass p-16 rounded-2xl border border-slate-700/50 text-center">
            <div className="text-4xl mb-4">🏛️</div>
            <p className="text-slate-400 text-lg mb-2">No venues yet.</p>
            <p className="text-slate-500 text-sm">Venues are created when organisers publish events.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {venues.map((v: any) => (
              <div key={v.id} className="glass p-6 rounded-2xl border border-slate-700/50 hover:border-blue-500/40 transition-all duration-300 hover:-translate-y-1 group">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-600/20 to-purple-600/20 border border-blue-500/30 rounded-xl flex items-center justify-center mb-4 group-hover:border-blue-500/60 transition-colors">
                  <span className="text-2xl">🏛️</span>
                </div>
                <h2 className="text-xl font-bold mb-1 group-hover:text-blue-400 transition-colors">{v.name}</h2>
                <p className="text-slate-400 text-sm mb-4 flex items-center gap-1.5">
                  <span>📍</span> {v.location}
                </p>
                <div className="flex gap-3 text-xs mb-4">
                  {v._count && (
                    <>
                      <span className="bg-slate-800 border border-slate-700 text-slate-300 px-2.5 py-1 rounded-lg">
                        💺 {v._count.seats} seats
                      </span>
                      <span className="bg-slate-800 border border-slate-700 text-slate-300 px-2.5 py-1 rounded-lg">
                        🎭 {v._count.events} event{v._count.events !== 1 ? 's' : ''}
                      </span>
                    </>
                  )}
                </div>
                {v.categories && v.categories.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {v.categories.map((c: any) => (
                      <span key={c.id} className="text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full">
                        {c.name}
                      </span>
                    ))}
                  </div>
                )}
                <Link
                  href="/events"
                  className="block text-center text-sm bg-gradient-to-r from-blue-600 to-purple-600 text-white py-2 rounded-xl hover:shadow-[0_0_15px_rgba(139,92,246,0.3)] transition-all font-semibold"
                >
                  Browse Events →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
