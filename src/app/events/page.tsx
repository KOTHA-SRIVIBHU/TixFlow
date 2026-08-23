'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function EventsPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [search, setSearch] = useState('');
  const router = useRouter();

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) setUser(JSON.parse(userStr));

    fetch('/api/events')
      .then(res => res.json())
      .then(data => {
        setEvents(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = events.filter(e =>
    e.title?.toLowerCase().includes(search.toLowerCase()) ||
    e.venue?.name?.toLowerCase().includes(search.toLowerCase()) ||
    e.venue?.location?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen relative">
      <div className="hero-glow opacity-30"></div>

      {/* Navbar */}
      <nav className="glass sticky top-0 z-50 px-6 py-4 flex justify-between items-center border-b border-slate-800">
        <Link href="/" className="font-bold text-xl tracking-tight">Tix<span className="text-blue-500">Flow</span></Link>
        <div className="flex gap-4 items-center">
          {user ? (
            <>
              <span className="text-sm text-slate-400 hidden md:block">{user.email}</span>
              <Link href="/dashboard" className="text-sm bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-full transition-colors">Dashboard</Link>
              <Link href="/logout" className="text-sm text-red-400 hover:text-red-300 transition-colors">Sign Out</Link>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm text-slate-300 hover:text-white">Log In</Link>
              <Link href="/register" className="text-sm bg-white text-slate-900 px-4 py-2 rounded-full hover:bg-slate-200 transition-colors">Sign Up</Link>
            </>
          )}
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-12 relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-4xl font-bold mb-1">Upcoming Events</h1>
            <p className="text-slate-400">{filtered.length} events found</p>
          </div>
          <input
            type="text"
            placeholder="Search events or venues..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm w-full md:w-72 focus:outline-none focus:border-blue-500"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <p className="text-2xl mb-2">No events found</p>
            <p className="text-sm">Check back later or try a different search.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((event: any) => (
              <div key={event.id} className="glass rounded-2xl overflow-hidden group hover:border-blue-500/50 transition-all duration-300 hover:-translate-y-1">
                <div className="h-44 bg-gradient-to-br from-blue-900/40 via-purple-900/40 to-slate-900 relative flex items-center justify-center">
                  <div className="text-5xl opacity-30 select-none">
                    {event.title?.charAt(0) || '🎭'}
                  </div>
                  <div className="absolute top-3 left-3">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      event.badge === 'Sold Out' ? 'bg-red-500/80 text-white' :
                      event.badge === 'Selling Fast' ? 'bg-orange-500/80 text-white' :
                      'bg-green-500/20 text-green-400 border border-green-500/30'
                    }`}>{event.badge || 'Available'}</span>
                  </div>
                  <div className="absolute top-3 right-3 bg-black/60 backdrop-blur px-2.5 py-1 rounded-lg">
                    <p className="text-xs text-slate-300">{new Date(event.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                </div>
                <div className="p-5">
                  <h2 className="text-xl font-bold mb-1 group-hover:text-blue-400 transition-colors line-clamp-1">{event.title}</h2>
                  <p className="text-slate-400 text-sm mb-1">{event.venue?.name}</p>
                  <p className="text-slate-500 text-xs mb-4">{event.venue?.location} • {event.time}</p>

                  {event.prices?.length > 0 && (
                    <div className="flex gap-2 flex-wrap mb-4">
                      {event.prices.map((p: any) => (
                        <span key={p.id} className="text-xs bg-slate-800 border border-slate-700 text-slate-300 px-2 py-0.5 rounded">
                          {p.category?.name}: ${p.price}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500">{event.availableSeats ?? '?'} / {event.totalSeats ?? '?'} seats left</span>
                    <Link
                      href={`/events/${event.id}`}
                      className={`text-sm font-semibold px-4 py-2 rounded-xl transition-all ${
                        event.badge === 'Sold Out'
                          ? 'bg-slate-700 text-slate-400 cursor-pointer'
                          : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:shadow-[0_0_15px_rgba(139,92,246,0.4)]'
                      }`}
                    >
                      {event.badge === 'Sold Out' ? 'Join Waitlist' : 'Book Seats'}
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
