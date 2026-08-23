'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Customer state
  const [bookings, setBookings] = useState<any[]>([]);

  // Organiser state
  const [myEvents, setMyEvents] = useState<any[]>([]);
  const [tab, setTab] = useState<'overview' | 'create' | 'edit' | 'analytics'>('overview');
  const [createMsg, setCreateMsg] = useState('');
  const [creating, setCreating] = useState(false);
  const [analyticsEvent, setAnalyticsEvent] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [venueName, setVenueName] = useState('');
  const [venueLocation, setVenueLocation] = useState('');
  const [categories, setCategories] = useState([
    { name: 'VIP', price: '200', rows: '2', cols: '10' },
    { name: 'Premium', price: '100', rows: '3', cols: '15' },
    { name: 'Standard', price: '50', rows: '5', cols: '20' }
  ]);

  // Edit state
  const [editEvent, setEditEvent] = useState<any>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editVenueName, setEditVenueName] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editPrices, setEditPrices] = useState<any[]>([]);
  const [editMsg, setEditMsg] = useState('');

  // Admin state
  const [allEvents, setAllEvents] = useState<any[]>([]);

  const openEdit = (event: any) => {
    setEditEvent(event);
    setEditTitle(event.title);
    setEditDesc(event.description || '');
    setEditDate(new Date(event.date).toISOString().split('T')[0]);
    setEditTime(event.time);
    setEditVenueName(event.venue?.name || '');
    setEditLocation(event.venue?.location || '');
    setEditPrices(event.prices?.map((p: any) => ({ ...p })) || []);
    setEditMsg('');
    setTab('edit');
  };

  const openAnalytics = async (event: any) => {
    setAnalyticsEvent(event);
    setAnalyticsLoading(true);
    setTab('analytics');
    const res = await fetch(`/api/events/${event.id}/analytics`);
    const data = await res.json();
    setAnalytics(res.ok ? data : null);
    setAnalyticsLoading(false);
  };

  const moveCatUp = (i: number) => {
    if (i === 0) return;
    const c = [...categories];
    [c[i], c[i-1]] = [c[i-1], c[i]];
    setCategories(c);
  };
  const moveCatDown = (i: number) => {
    if (i === categories.length - 1) return;
    const c = [...categories];
    [c[i], c[i+1]] = [c[i+1], c[i]];
    setCategories(c);
  };
  const updateCat = (i: number, field: string, val: string) => {
    const c = [...categories];
    (c[i] as any)[field] = val;
    setCategories(c);
  };

  const loadOrgData = (uid: string) => {
    fetch('/api/events').then(r => r.json()).then(data => {
      setMyEvents(Array.isArray(data) ? data.filter((e: any) => e.organiserId === uid) : []);
    });
  };

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) { router.push('/login'); return; }
    const u = JSON.parse(userData);
    setUser(u);
    setLoading(false);

    if (u.role === 'CUSTOMER') {
      fetch('/api/bookings/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: u.id })
      }).then(r => r.json()).then(data => setBookings(Array.isArray(data) ? data : []));
    }
    if (u.role === 'ORGANISER') loadOrgData(u.id);
    if (u.role === 'ADMIN') {
      fetch('/api/events').then(r => r.json()).then(data => setAllEvents(Array.isArray(data) ? data : []));
    }
  }, [router]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setCreateMsg('Publishing event...');
    const res = await fetch('/api/events/create-with-venue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, date, time, venueName, location: venueLocation, organiserId: user.id, categories })
    });
    const data = await res.json();
    if (res.ok) {
      setCreateMsg(`✓ "${title}" published! ${data.seatCount} seats created.`);
      setTitle(''); setDescription(''); setDate(''); setTime(''); setVenueName(''); setVenueLocation('');
      setCategories([{ name: 'VIP', price: '200', rows: '2', cols: '10' }, { name: 'Premium', price: '100', rows: '3', cols: '15' }, { name: 'Standard', price: '50', rows: '5', cols: '20' }]);
      loadOrgData(user.id);
      setTimeout(() => { setTab('overview'); setCreateMsg(''); }, 3000);
    } else {
      setCreateMsg(`Error: ${data.error}`);
    }
    setCreating(false);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditMsg('Saving...');
    const res = await fetch('/api/events/edit', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: editEvent.id,
        title: editTitle, description: editDesc, date: editDate, time: editTime,
        venueName: editVenueName, location: editLocation,
        prices: editPrices.map(p => ({ categoryId: p.categoryId, price: parseFloat(String(p.price)) }))
      })
    });
    const data = await res.json();
    if (res.ok) {
      setEditMsg('✓ Saved!');
      loadOrgData(user.id);
      setTimeout(() => { setTab('overview'); setEditEvent(null); setEditMsg(''); }, 1500);
    } else {
      setEditMsg(`Error: ${data.error}`);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!confirm('Cancel entire booking? All seats will be released and waitlisted customers will be notified.')) return;
    const res = await fetch('/api/bookings/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId })
    });
    if (res.ok) {
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'CANCELLED' } : b));
    } else {
      alert('Failed to cancel booking.');
    }
  };

  const handleCancelSeat = async (bookingSeatId: string, bookingId: string, seatLabel: string) => {
    if (!confirm(`Cancel seat ${seatLabel}? That seat's price will be refunded and the next waitlisted customer will be notified.`)) return;
    const res = await fetch('/api/bookings/cancel-seat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingSeatId, userId: user.id })
    });
    const data = await res.json();
    if (res.ok) {
      if (data.bookingCancelled) {
        // Last seat — whole booking cancelled
        setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'CANCELLED', seats: [] } : b));
      } else {
        // Remove just this seat from state
        setBookings(prev => prev.map(b => b.id === bookingId
          ? { ...b, totalAmount: b.totalAmount - data.refundAmount, seats: b.seats.filter((s: any) => s.id !== bookingSeatId) }
          : b
        ));
      }
      alert(data.message);
    } else {
      alert(data.error || 'Failed to cancel seat.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/');
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  const confirmedBookings = bookings.filter(b => b.status === 'CONFIRMED');
  const cancelledBookings = bookings.filter(b => b.status === 'CANCELLED');
  const totalSpent = confirmedBookings.reduce((s, b) => s + b.totalAmount, 0);

  return (
    <div className="min-h-screen relative bg-slate-950">
      <div className="hero-glow opacity-30"></div>

      <nav className="glass sticky top-0 z-50 px-6 py-4 flex justify-between items-center border-b border-slate-800">
        <Link href="/" className="font-bold text-xl tracking-tight">Tix<span className="text-blue-500">Flow</span></Link>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 text-sm">
            <span className="text-white font-medium">{user.email}</span>
            <span className={`px-2 py-0.5 rounded text-xs font-bold ${
              user.role === 'ADMIN' ? 'bg-red-500/20 text-red-400' :
              user.role === 'ORGANISER' ? 'bg-purple-500/20 text-purple-400' :
              'bg-blue-500/20 text-blue-400'
            }`}>{user.role}</span>
          </div>
          <Link href="/events" className="text-sm text-slate-400 hover:text-white transition-colors">Events</Link>
          <button onClick={handleLogout} className="text-sm text-red-400 hover:text-white bg-red-500/10 hover:bg-red-500/80 px-3 py-1.5 rounded-lg transition-all">Sign Out</button>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-8 relative z-10">
        <h1 className="text-3xl font-bold mb-8">Dashboard</h1>

        {/* ── CUSTOMER VIEW ── */}
        {user.role === 'CUSTOMER' && (
          <div>
            {/* Stats row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {[
                { label: 'Total Bookings', value: bookings.length, color: 'text-white' },
                { label: 'Active', value: confirmedBookings.length, color: 'text-green-400' },
                { label: 'Cancelled', value: cancelledBookings.length, color: 'text-red-400' },
                { label: 'Total Spent', value: `$${totalSpent}`, color: 'text-blue-400' },
              ].map(s => (
                <div key={s.label} className="glass p-4 rounded-xl border border-slate-700/50 text-center">
                  <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                  <p className="text-slate-500 text-xs mt-1">{s.label}</p>
                </div>
              ))}
            </div>

            <h2 className="text-xl font-semibold mb-4">My Bookings</h2>
            {bookings.length === 0 ? (
              <div className="glass p-12 rounded-2xl text-center border border-slate-700/50">
                <div className="text-4xl mb-3">🎟️</div>
                <p className="text-slate-400 mb-4">No bookings yet. Find your next event!</p>
                <Link href="/events" className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-2.5 rounded-full text-white font-semibold hover:shadow-[0_0_15px_rgba(139,92,246,0.3)] transition-all inline-block">Browse Events →</Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {bookings.map((b: any) => (
                  <div key={b.id} className={`glass p-5 rounded-2xl border transition-all ${b.status === 'CONFIRMED' ? 'border-slate-700/50 hover:border-blue-500/30' : 'border-slate-800/50 opacity-70'}`}>
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1 mr-3">
                        <h3 className="font-bold">{b.event?.title}</h3>
                        <p className="text-slate-400 text-xs mt-0.5">{b.event?.venue?.name} • {b.event ? new Date(b.event.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : ''} {b.event?.time}</p>
                      </div>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                        b.status === 'CONFIRMED' ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-slate-700 text-slate-400'
                      }`}>{b.status}</span>
                    </div>

                    {/* Per-seat list with individual cancel */}
                    <div className="flex flex-col gap-1.5 mb-3">
                      {b.seats?.map((s: any) => {
                        const seatLabel = `Row ${s.eventSeat?.seat?.row}, Seat ${s.eventSeat?.seat?.column}`;
                        return (
                          <div key={s.id} className="flex justify-between items-center text-xs bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                            <span className="text-slate-300">{seatLabel}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500">{s.eventSeat?.seat?.category?.name}</span>
                              {b.status === 'CONFIRMED' && (
                                <button
                                  onClick={() => handleCancelSeat(s.id, b.id, seatLabel)}
                                  className="text-red-400 hover:text-white hover:bg-red-500 px-1.5 py-0.5 rounded text-[10px] border border-red-500/30 transition-all"
                                  title="Cancel this seat only"
                                >
                                  Cancel Seat
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-slate-800">
                      <span className="font-bold text-green-400">${b.totalAmount}</span>
                      <div className="flex gap-2 items-center">
                        {b.qrCodeUrl && b.status === 'CONFIRMED' && (
                          <div className="group relative">
                            <img src={b.qrCodeUrl} alt="QR" className="w-10 h-10 bg-white rounded p-0.5 cursor-pointer" title="Your QR ticket" />
                            <div className="absolute bottom-12 right-0 hidden group-hover:block z-10">
                              <img src={b.qrCodeUrl} alt="QR Large" className="w-32 h-32 bg-white rounded-lg p-1 shadow-2xl border border-slate-700" />
                            </div>
                          </div>
                        )}
                        {b.status === 'CONFIRMED' && b.seats?.length > 1 && (
                          <button onClick={() => handleCancelBooking(b.id)} className="text-xs text-red-400 hover:text-white hover:bg-red-500 px-3 py-1.5 rounded-lg border border-red-500/30 transition-all">
                            Cancel All
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── ORGANISER VIEW ── */}
        {user.role === 'ORGANISER' && (
          <div>
            <div className="flex gap-0 mb-8 border-b border-slate-800">
              {[['overview', 'My Events'], ['create', '+ Create Event']].map(([key, label]) => (
                <button key={key} onClick={() => setTab(key as any)}
                  className={`px-5 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
                    tab === key ? 'border-purple-500 text-white' : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >{label}</button>
              ))}
            </div>

            {/* Overview */}
            {tab === 'overview' && (
              <div>
                {myEvents.length === 0 ? (
                  <div className="glass p-12 rounded-2xl text-center border border-slate-700/50">
                    <div className="text-4xl mb-3">🎪</div>
                    <p className="text-slate-400 mb-4">No events created yet.</p>
                    <button onClick={() => setTab('create')} className="bg-purple-600 hover:bg-purple-500 px-6 py-2.5 rounded-full text-white font-semibold transition-colors">Create First Event</button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {myEvents.map((e: any) => {
                      const soldPct = e.totalSeats > 0 ? Math.round(((e.totalSeats - e.availableSeats) / e.totalSeats) * 100) : 0;
                      return (
                        <div key={e.id} className="glass p-5 rounded-2xl border border-slate-700/50 hover:border-purple-500/40 transition-all">
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="font-bold text-lg leading-tight">{e.title}</h3>
                            <span className={`text-xs px-2.5 py-1 rounded-full font-bold shrink-0 ml-2 ${
                              e.badge === 'Sold Out' ? 'bg-red-500/20 text-red-400' :
                              e.badge === 'Selling Fast' ? 'bg-orange-500/20 text-orange-400' :
                              'bg-green-500/20 text-green-400'
                            }`}>{e.badge}</span>
                          </div>
                          <p className="text-slate-400 text-sm mb-1">{e.venue?.name}, {e.venue?.location}</p>
                          <p className="text-slate-500 text-xs mb-3">{e.date ? new Date(e.date).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ''} at {e.time}</p>

                          {/* Seat fill bar */}
                          <div className="mb-3">
                            <div className="flex justify-between text-xs text-slate-500 mb-1">
                              <span>{e.totalSeats - e.availableSeats} booked</span>
                              <span>{soldPct}% sold</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full transition-all" style={{ width: `${soldPct}%` }}></div>
                            </div>
                          </div>

                          <div className="flex gap-2 flex-wrap mb-3">
                            {e.prices?.map((p: any) => (
                              <span key={p.id} className="text-xs bg-slate-800 border border-slate-700 px-2 py-0.5 rounded">{p.category?.name}: ${p.price}</span>
                            ))}
                          </div>

                          <div className="flex gap-2">
                            <Link href={`/events/${e.id}`} className="flex-1 text-center text-xs bg-slate-700 hover:bg-slate-600 px-3 py-2 rounded-lg transition-colors">Seat Map</Link>
                            <button onClick={() => openEdit(e)} className="flex-1 text-xs bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white border border-purple-500/30 px-3 py-2 rounded-lg transition-all">Edit</button>
                            <button onClick={() => openAnalytics(e)} className="flex-1 text-xs bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/30 px-3 py-2 rounded-lg transition-all">Analytics</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Create */}
            {tab === 'create' && (
              <div className="glass p-8 rounded-2xl border border-slate-700/50 max-w-2xl">
                <h2 className="text-xl font-bold mb-6">Create New Event</h2>
                {createMsg && (
                  <div className={`mb-4 p-3 rounded-xl text-sm border ${
                    createMsg.startsWith('✓') ? 'bg-green-500/10 border-green-500/30 text-green-400' :
                    createMsg.startsWith('Error') ? 'bg-red-500/10 border-red-500/30 text-red-400' :
                    'bg-blue-500/10 border-blue-500/30 text-blue-400'
                  }`}>{createMsg}</div>
                )}
                <form onSubmit={handleCreateEvent} className="flex flex-col gap-4">
                  <div>
                    <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Event Title *</label>
                    <input type="text" value={title} onChange={e => setTitle(e.target.value)} required placeholder="e.g. Taylor Swift — Eras Tour" className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Description</label>
                    <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Describe your event..." className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none resize-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Date *</label>
                      <input type="date" value={date} onChange={e => setDate(e.target.value)} required min={new Date().toISOString().split('T')[0]} className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Time *</label>
                      <input type="time" value={time} onChange={e => setTime(e.target.value)} required className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Venue Name *</label>
                      <input type="text" value={venueName} onChange={e => setVenueName(e.target.value)} required placeholder="e.g. Sydney Opera House" className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Location *</label>
                      <input type="text" value={venueLocation} onChange={e => setVenueLocation(e.target.value)} required placeholder="e.g. Sydney, NSW" className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs text-slate-400 uppercase tracking-wider">Seat Categories *</label>
                      <button type="button" onClick={() => setCategories([...categories, { name: 'Economy', price: '30', rows: '2', cols: '15' }])} className="text-xs bg-slate-700 hover:bg-slate-600 px-2.5 py-1 rounded-lg transition-colors">+ Add</button>
                    </div>
                    <div className="flex flex-col gap-2">
                      {categories.map((cat, idx) => (
                        <div key={idx} className="flex items-center gap-2 p-3 bg-slate-800/60 rounded-xl border border-slate-700">
                          <div className="flex flex-col gap-0.5">
                            <button type="button" onClick={() => moveCatUp(idx)} disabled={idx === 0} className="text-slate-500 hover:text-white text-[10px] leading-none disabled:opacity-20">▲</button>
                            <button type="button" onClick={() => moveCatDown(idx)} disabled={idx === categories.length - 1} className="text-slate-500 hover:text-white text-[10px] leading-none disabled:opacity-20">▼</button>
                          </div>
                          <div className="grid grid-cols-4 gap-2 flex-1">
                            <div>
                              <label className="text-[9px] text-slate-500 block mb-0.5">Name</label>
                              <input type="text" value={cat.name} onChange={e => updateCat(idx, 'name', e.target.value)} className="w-full p-1.5 text-xs bg-slate-900 border border-slate-700 rounded focus:border-purple-500 outline-none" />
                            </div>
                            <div>
                              <label className="text-[9px] text-slate-500 block mb-0.5">Price $</label>
                              <input type="number" min="0" value={cat.price} onChange={e => updateCat(idx, 'price', e.target.value)} className="w-full p-1.5 text-xs bg-slate-900 border border-slate-700 rounded focus:border-purple-500 outline-none" />
                            </div>
                            <div>
                              <label className="text-[9px] text-slate-500 block mb-0.5">Rows</label>
                              <input type="number" min="1" max="26" value={cat.rows} onChange={e => updateCat(idx, 'rows', e.target.value)} className="w-full p-1.5 text-xs bg-slate-900 border border-slate-700 rounded focus:border-purple-500 outline-none" />
                            </div>
                            <div>
                              <label className="text-[9px] text-slate-500 block mb-0.5">Cols</label>
                              <input type="number" min="1" max="50" value={cat.cols} onChange={e => updateCat(idx, 'cols', e.target.value)} className="w-full p-1.5 text-xs bg-slate-900 border border-slate-700 rounded focus:border-purple-500 outline-none" />
                            </div>
                          </div>
                          {categories.length > 1 && (
                            <button type="button" onClick={() => setCategories(categories.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-300 text-sm shrink-0">✕</button>
                          )}
                        </div>
                      ))}
                      <p className="text-xs text-slate-500">
                        Total seats: <span className="text-white font-bold">{categories.reduce((s, c) => s + (parseInt(c.rows)||0)*(parseInt(c.cols)||0), 0)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setTab('overview')} className="flex-1 bg-slate-800 hover:bg-slate-700 py-3 rounded-xl transition-colors text-sm">Cancel</button>
                    <button type="submit" disabled={creating} className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl shadow-lg shadow-purple-500/20 transition-all disabled:opacity-60 text-sm">
                      {creating ? 'Publishing...' : 'Publish Event'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Edit */}
            {tab === 'edit' && editEvent && (
              <div className="glass p-8 rounded-2xl border border-slate-700/50 max-w-2xl">
                <h2 className="text-xl font-bold mb-6">Edit: {editEvent.title}</h2>
                {editMsg && (
                  <div className={`mb-4 p-3 rounded-xl text-sm border ${
                    editMsg.startsWith('✓') ? 'bg-green-500/10 border-green-500/30 text-green-400' :
                    editMsg.startsWith('Error') ? 'bg-red-500/10 border-red-500/30 text-red-400' :
                    'bg-blue-500/10 border-blue-500/30 text-blue-400'
                  }`}>{editMsg}</div>
                )}
                <form onSubmit={handleEditSubmit} className="flex flex-col gap-4">
                  <div>
                    <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Event Title</label>
                    <input type="text" value={editTitle} onChange={e => setEditTitle(e.target.value)} required className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Description</label>
                    <textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} rows={2} className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none resize-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Date</label>
                      <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} required className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Time</label>
                      <input type="time" value={editTime} onChange={e => setEditTime(e.target.value)} required className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Venue Name</label>
                      <input type="text" value={editVenueName} onChange={e => setEditVenueName(e.target.value)} className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-1">Location</label>
                      <input type="text" value={editLocation} onChange={e => setEditLocation(e.target.value)} className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl focus:border-purple-500 outline-none" />
                    </div>
                  </div>
                  {editPrices.length > 0 && (
                    <div>
                      <label className="text-xs text-slate-400 uppercase tracking-wider block mb-2">Category Pricing</label>
                      <div className="flex flex-col gap-2">
                        {editPrices.map((p: any, idx: number) => (
                          <div key={p.id || idx} className="flex items-center justify-between bg-slate-800 border border-slate-700 p-3 rounded-xl">
                            <span className="text-sm font-medium">{p.category?.name}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-400 text-sm">$</span>
                              <input type="number" min="0" value={p.price}
                                onChange={ev => {
                                  const n = [...editPrices];
                                  n[idx] = { ...n[idx], price: ev.target.value };
                                  setEditPrices(n);
                                }}
                                className="w-24 p-2 text-sm bg-slate-900 border border-slate-700 rounded text-right outline-none focus:border-purple-500"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => { setTab('overview'); setEditEvent(null); }} className="flex-1 bg-slate-800 hover:bg-slate-700 py-3 rounded-xl transition-colors text-sm">Cancel</button>
                    <button type="submit" className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl transition-all text-sm">Save Changes</button>
                  </div>
                </form>
              </div>
            )}

            {/* Analytics */}
            {tab === 'analytics' && (
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <button onClick={() => setTab('overview')} className="text-slate-400 hover:text-white text-sm">← Back</button>
                  <h2 className="text-xl font-bold">{analyticsEvent?.title} — Analytics</h2>
                </div>
                {analyticsLoading ? (
                  <div className="flex justify-center py-12">
                    <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : analytics ? (
                  <div>
                    {/* KPI Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                      {[
                        { label: 'Total Revenue', value: `$${analytics.stats.totalRevenue.toFixed(0)}`, color: 'text-green-400', icon: '💰' },
                        { label: 'Confirmed Bookings', value: analytics.stats.totalBookings, color: 'text-blue-400', icon: '🎟️' },
                        { label: 'Seats Booked', value: `${analytics.stats.bookedSeats}/${analytics.stats.totalSeats}`, color: 'text-purple-400', icon: '💺' },
                        { label: 'Waitlist', value: analytics.stats.waitlistCount, color: 'text-amber-400', icon: '📋' },
                      ].map(s => (
                        <div key={s.label} className="glass p-5 rounded-2xl border border-slate-700/50">
                          <div className="text-2xl mb-1">{s.icon}</div>
                          <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                          <p className="text-slate-500 text-xs mt-1">{s.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Seat fill bar */}
                    <div className="glass p-5 rounded-2xl border border-slate-700/50 mb-6">
                      <h3 className="font-bold mb-3">Seat Utilisation</h3>
                      <div className="flex gap-1 h-6 rounded-lg overflow-hidden">
                        {analytics.stats.totalSeats > 0 && (
                          <>
                            <div style={{ width: `${(analytics.stats.bookedSeats/analytics.stats.totalSeats)*100}%` }} className="bg-gradient-to-r from-blue-600 to-purple-600 flex items-center justify-center text-[10px] text-white font-bold">
                              {analytics.stats.bookedSeats > 0 ? `${analytics.stats.bookedSeats} Booked` : ''}
                            </div>
                            <div style={{ width: `${(analytics.stats.heldSeats/analytics.stats.totalSeats)*100}%` }} className="bg-amber-500/60 flex items-center justify-center text-[10px] text-white">
                              {analytics.stats.heldSeats > 0 ? `${analytics.stats.heldSeats} Held` : ''}
                            </div>
                            <div style={{ width: `${(analytics.stats.availableSeats/analytics.stats.totalSeats)*100}%` }} className="bg-slate-700 flex items-center justify-center text-[10px] text-slate-400">
                              {analytics.stats.availableSeats > 0 ? `${analytics.stats.availableSeats} Open` : ''}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* By category */}
                    {analytics.revenueByCategory.length > 0 && (
                      <div className="glass p-5 rounded-2xl border border-slate-700/50 mb-6">
                        <h3 className="font-bold mb-4">Revenue by Category</h3>
                        <div className="flex flex-col gap-3">
                          {analytics.revenueByCategory.map((r: any) => (
                            <div key={r.name} className="flex justify-between items-center">
                              <span className="text-sm font-medium">{r.name}</span>
                              <div className="flex gap-6 text-sm">
                                <span className="text-slate-400">{r.booked} sold</span>
                                <span className="font-bold text-green-400">${r.revenue}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recent bookings */}
                    {analytics.recentBookings.length > 0 && (
                      <div className="glass p-5 rounded-2xl border border-slate-700/50">
                        <h3 className="font-bold mb-4">Recent Bookings</h3>
                        <div className="flex flex-col gap-2">
                          {analytics.recentBookings.map((b: any) => (
                            <div key={b.id} className="flex justify-between items-center text-sm py-2 border-b border-slate-800 last:border-0">
                              <span className="text-slate-300 truncate flex-1">{b.userEmail}</span>
                              <div className="flex gap-4 items-center shrink-0 ml-2">
                                <span className="text-slate-500 text-xs">{b.seats} seat{b.seats > 1 ? 's' : ''}</span>
                                <span className="font-bold text-green-400">${b.amount}</span>
                                <span className="text-slate-600 text-xs">{new Date(b.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-red-400">Failed to load analytics.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── ADMIN VIEW ── */}
        {user.role === 'ADMIN' && (
          <div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {[
                { label: 'Total Events', value: allEvents.length, color: 'text-white' },
                { label: 'Total Seats', value: allEvents.reduce((s: number, e: any) => s + (e.totalSeats||0), 0), color: 'text-blue-400' },
                { label: 'Sold Out', value: allEvents.filter((e: any) => e.badge === 'Sold Out').length, color: 'text-red-400' },
                { label: 'Selling Fast', value: allEvents.filter((e: any) => e.badge === 'Selling Fast').length, color: 'text-orange-400' },
              ].map(s => (
                <div key={s.label} className="glass p-5 rounded-2xl border border-slate-700/50 text-center">
                  <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                  <p className="text-slate-500 text-xs mt-1">{s.label}</p>
                </div>
              ))}
            </div>
            <h2 className="text-xl font-bold mb-4">All Events</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {allEvents.map((e: any) => (
                <div key={e.id} className="glass p-5 rounded-2xl border border-slate-700/50">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold">{e.title}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      e.badge === 'Sold Out' ? 'bg-red-500/20 text-red-400' :
                      e.badge === 'Selling Fast' ? 'bg-orange-500/20 text-orange-400' :
                      'bg-green-500/20 text-green-400'
                    }`}>{e.badge}</span>
                  </div>
                  <p className="text-slate-400 text-sm">{e.date ? new Date(e.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : ''} · {e.venue?.name}, {e.venue?.location}</p>
                  <div className="flex justify-between items-center mt-3">
                    <span className="text-slate-500 text-xs">{e.availableSeats} / {e.totalSeats} available</span>
                    <Link href={`/events/${e.id}`} className="text-blue-400 hover:underline text-sm">View →</Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
