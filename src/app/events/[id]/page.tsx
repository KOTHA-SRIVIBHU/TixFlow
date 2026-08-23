'use client';
import { useEffect, useState, use, useCallback } from 'react';
import Link from 'next/link';

export default function SeatMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = use(params);
  const [eventData, setEventData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState(false);
  const [booking, setBooking] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'info' | 'success' | 'error' | 'warn' } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>('');
  const [confirmedQR, setConfirmedQR] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string>('');
  const [waitlistMsg, setWaitlistMsg] = useState('');
  const [waitlistType, setWaitlistType] = useState<'success' | 'error' | ''>('');
  const [selectedWaitlistCat, setSelectedWaitlistCat] = useState('');
  const [holdCountdown, setHoldCountdown] = useState<number | null>(null);
  const [lastSeenAvailable, setLastSeenAvailable] = useState<Record<string, boolean>>({});

  const showMsg = (text: string, type: 'info' | 'success' | 'error' | 'warn' = 'info') => {
    setMessage({ text, type });
    // Always auto-dismiss — never causes layout shift
    setTimeout(() => setMessage(null), 4000);
  };

  const fetchSeats = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${eventId}/seats`);
      const data = await res.json();
      if (!res.ok) return;

      // Detect newly freed seats in sold-out categories
      if (eventData?.seats && data.seats) {
        const newAvail: Record<string, boolean> = {};
        data.seats.forEach((s: any) => {
          newAvail[s.seat.categoryId] = (newAvail[s.seat.categoryId] || false) || s.status === 'AVAILABLE';
        });
        Object.entries(newAvail).forEach(([catId, hasAvail]) => {
          if (hasAvail && lastSeenAvailable[catId] === false) {
            const catName = data.event.prices.find((p: any) => p.categoryId === catId)?.category?.name || '';
            showMsg(`🎉 Seats just opened in ${catName}! Book now before they're gone.`, 'warn');
          }
        });
        setLastSeenAvailable(newAvail);
      }
      setEventData(data);
    } catch { /* ignore */ }
    setLoading(false);
  }, [eventId, eventData?.seats, lastSeenAvailable]);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const u = JSON.parse(userStr);
      setUserId(u.id);
      setUserRole(u.role);
    }
    fetchSeats();
    const interval = setInterval(fetchSeats, 5000);
    return () => clearInterval(interval);
  }, [eventId]);

  // Live hold countdown
  useEffect(() => {
    if (!eventData?.seats || !userId) return;
    const myHeld = eventData.seats.filter((s: any) => s.status === 'HELD' && s.heldByUserId === userId);
    if (myHeld.length === 0) { setHoldCountdown(null); return; }
    const earliest = myHeld.reduce((min: number, s: any) => {
      const exp = new Date(s.holdExpiresAt).getTime();
      return exp < min ? exp : min;
    }, Infinity);
    setHoldCountdown(Math.max(0, Math.floor((earliest - Date.now()) / 1000)));
  }, [eventData?.seats, userId]);

  useEffect(() => {
    if (holdCountdown === null) return;
    if (holdCountdown <= 0) {
      setHoldCountdown(null);
      showMsg('Your seat hold expired. Please re-select your seats.', 'error');
      fetchSeats();
      return;
    }
    const t = setTimeout(() => setHoldCountdown(c => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [holdCountdown]);

  const handleSeatClick = async (es: any) => {
    if (!userId) { showMsg('Please log in to select seats.', 'error'); return; }

    if (userRole === 'ORGANISER' || userRole === 'ADMIN') {
      showMsg('Organisers and Admins cannot book seats. Use a customer account to book.', 'error');
      return;
    }

    const isMyHold = es.status === 'HELD' && es.heldByUserId === userId;

    // DESELECT — clicking your own held seat releases it
    if (isMyHold) {
      if (holding) return;
      setHolding(true);
      showMsg('Releasing seat...', 'info');
      const res = await fetch('/api/seats/release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seatId: es.id, userId })
      });
      const data = await res.json();
      if (res.ok) {
        showMsg('Seat deselected.', 'info');
        fetchSeats();
      } else {
        showMsg(data.error || 'Could not release seat.', 'error');
      }
      setHolding(false);
      return;
    }

    // HOLD — clicking an available seat
    if (es.status !== 'AVAILABLE') return;
    if (holding) return;
    setHolding(true);
    showMsg('Selecting seat...', 'info');
    const res = await fetch('/api/seats/hold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seatId: es.id, userId })
    });
    const data = await res.json();
    if (res.ok) {
      showMsg('✓ Seat selected — 10 minutes to complete checkout.', 'success');
      fetchSeats();
    } else {
      showMsg(data.error || 'Could not select seat.', 'error');
    }
    setHolding(false);
  };

  const completeCheckout = async () => {
    if (!userId || booking) return;
    setBooking(true);
    showMsg('Processing booking...', 'info');
    const res = await fetch('/api/bookings/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, eventId })
    });
    const data = await res.json();
    if (res.ok) {
      setConfirmedRef(data.bookingRef);
      setConfirmedQR(data.booking.qrCodeUrl);
      setHoldCountdown(null);
      showMsg(`🎟️ Booking confirmed! Ref: ${data.bookingRef}`, 'success');
      fetchSeats();
    } else {
      showMsg(data.error || 'Booking failed.', 'error');
    }
    setBooking(false);
  };

  const joinWaitlist = async () => {
    if (!userId) { showMsg('Log in first.', 'error'); return; }
    if (!selectedWaitlistCat) { setWaitlistMsg('Please select a category first.'); setWaitlistType('error'); return; }
    setWaitlistMsg('Joining...');
    const res = await fetch('/api/waitlist/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, eventId, categoryId: selectedWaitlistCat })
    });
    const data = await res.json();
    if (res.ok) {
      setWaitlistMsg(`✓ You're #${data.position} in the queue!`);
      setWaitlistType('success');
    } else {
      setWaitlistMsg(data.error || 'Failed to join waitlist.');
      setWaitlistType('error');
    }
  };

  const downloadQR = () => {
    if (!confirmedQR) return;
    const a = document.createElement('a');
    a.href = confirmedQR;
    a.download = `ticket-${confirmedRef}.png`;
    a.click();
  };

  const fmt = (secs: number) => `${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, '0')}`;

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  if (!eventData?.event) return (
    <div className="p-12 text-center">
      <p className="text-red-400 text-xl mb-4">Event not found</p>
      <Link href="/events" className="text-blue-400 hover:underline">← Back to Events</Link>
    </div>
  );

  const { event, seats } = eventData;
  const rows: Record<string, any[]> = {};
  seats.forEach((es: any) => {
    if (!rows[es.seat.row]) rows[es.seat.row] = [];
    rows[es.seat.row].push(es);
  });

  const myHeldSeats = seats.filter((es: any) => es.status === 'HELD' && es.heldByUserId === userId);
  const totalPrice = myHeldSeats.reduce((sum: number, es: any) => {
    return sum + (event.prices.find((p: any) => p.categoryId === es.seat.categoryId)?.price || 0);
  }, 0);

  const catStats: Record<string, { name: string; available: number; total: number; price: number }> = {};
  event.prices.forEach((p: any) => {
    catStats[p.categoryId] = { name: p.category?.name, available: 0, total: 0, price: p.price };
  });
  seats.forEach((es: any) => {
    const s = catStats[es.seat.categoryId];
    if (s) { s.total++; if (es.status === 'AVAILABLE') s.available++; }
  });

  const palette = [
    { border: 'border-yellow-500/70', bg: 'bg-yellow-500/15', solid: 'bg-yellow-500', text: 'text-yellow-400' },
    { border: 'border-blue-500/70', bg: 'bg-blue-500/15', solid: 'bg-blue-500', text: 'text-blue-400' },
    { border: 'border-green-500/70', bg: 'bg-green-500/15', solid: 'bg-green-500', text: 'text-green-400' },
    { border: 'border-pink-500/70', bg: 'bg-pink-500/15', solid: 'bg-pink-500', text: 'text-pink-400' },
    { border: 'border-teal-500/70', bg: 'bg-teal-500/15', solid: 'bg-teal-500', text: 'text-teal-400' },
  ];
  const catPalette: Record<string, typeof palette[0]> = {};
  event.prices.forEach((p: any, i: number) => { catPalette[p.categoryId] = palette[i % palette.length]; });

  const msgColors = {
    success: 'bg-green-500/10 border-green-500/30 text-green-400',
    error: 'bg-red-500/10 border-red-500/30 text-red-400',
    warn: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
    info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
  };

  const urgentTimer = holdCountdown !== null && holdCountdown < 120;
  const isBookingRole = !userRole || userRole === 'CUSTOMER';

  return (
    <div className="min-h-screen relative bg-slate-950">
      <div className="hero-glow opacity-30"></div>

      <nav className="glass sticky top-0 z-50 px-6 py-3.5 flex justify-between items-center border-b border-slate-800">
        <Link href="/events" className="text-slate-400 hover:text-white flex items-center gap-2 text-sm transition-colors">
          ← Back to Events
        </Link>
        <div className="flex items-center gap-3">
          {holdCountdown !== null && (
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-bold border ${
              urgentTimer ? 'border-red-500/50 bg-red-500/10 text-red-400 animate-pulse' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
            }`}>
              ⏱ {fmt(holdCountdown)} left
            </div>
          )}
          {userId ? (
            <Link href="/dashboard" className="text-sm bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-full transition-colors">Dashboard</Link>
          ) : (
            <Link href={`/login?redirect=/events/${eventId}`} className="text-sm bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-full transition-colors">Log In to Book</Link>
          )}
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-6 relative z-10">
        {/* Header */}
        <div className="mb-5">
          <h1 className="text-3xl font-bold mb-2">{event.title}</h1>
          <div className="flex flex-wrap gap-4 text-sm text-slate-400">
            <span>📍 {event.venue.name}, {event.venue.location}</span>
            <span>📅 {new Date(event.date).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            <span>🕐 {event.time}</span>
          </div>
          {event.description && <p className="mt-2 text-slate-400 text-sm max-w-2xl">{event.description}</p>}
        </div>

        {/* Role warning for org/admin */}
        {(userRole === 'ORGANISER' || userRole === 'ADMIN') && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-sm">
            ⚠️ You are logged in as <strong>{userRole}</strong>. Organisers and Admins cannot book tickets. Log in with a Customer account to purchase seats.
          </div>
        )}

        {/* Status message rendered as fixed toast — no layout impact */}

        {/* Confirmed ticket */}
        {confirmedQR && (
          <div className="mb-6 p-8 glass rounded-2xl border border-green-500/30 flex flex-col items-center">
            <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mb-3">
              <span className="text-green-400 text-2xl">✓</span>
            </div>
            <h3 className="text-xl font-bold text-green-400 mb-1">Booking Confirmed!</h3>
            <p className="text-slate-400 text-sm mb-4">Ref: <span className="font-mono text-white">{confirmedRef}</span></p>
            <img src={confirmedQR} alt="QR Ticket" className="w-44 h-44 rounded-xl bg-white p-2.5 mb-4" />
            <div className="flex gap-3">
              <button onClick={downloadQR} className="text-sm bg-slate-700 hover:bg-slate-600 px-4 py-2.5 rounded-xl transition-colors">⬇️ Download Ticket</button>
              <Link href="/dashboard" className="text-sm bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl transition-colors">View in Dashboard →</Link>
            </div>
          </div>
        )}

        {/* Category stats */}
        <div className="flex flex-wrap gap-3 mb-5">
          {Object.entries(catStats).map(([catId, stat]) => {
            const pal = catPalette[catId] || palette[0];
            const pct = stat.total > 0 ? Math.round((stat.available / stat.total) * 100) : 0;
            return (
              <div key={catId} className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${pal.border} ${pal.bg} text-sm`}>
                <div className={`w-2.5 h-2.5 rounded-sm ${pal.solid}`}></div>
                <span className="font-medium">{stat.name}</span>
                <span className="text-slate-400">•</span>
                <span className={pal.text}>${stat.price}</span>
                <span className="text-slate-500 text-xs">{stat.available}/{stat.total} left</span>
                {pct === 0 && <span className="text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded-full">Sold Out</span>}
                {pct > 0 && pct <= 20 && <span className="text-xs bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded-full">Almost Gone</span>}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col xl:flex-row gap-6">
          {/* Seat Map */}
          <div className="glass p-6 rounded-2xl border border-slate-700/50 flex-1 overflow-x-auto">
            <div className="min-w-max mx-auto">
              {/* Stage */}
              <div className="flex justify-center mb-10">
                <div className="px-20 py-3 border border-slate-600 rounded-lg bg-gradient-to-b from-slate-700/60 to-slate-800/60 text-slate-400 text-xs uppercase tracking-widest">
                  ✦ Stage / Screen ✦
                </div>
              </div>

              {/* Rows */}
              <div className="flex flex-col gap-1 items-center">
                {Object.keys(rows).sort().map(rowName => (
                  <div key={rowName} className="flex gap-1 items-center">
                    <span className="w-6 text-slate-600 text-[10px] text-right pr-1 font-mono">{rowName}</span>
                    <div className="flex gap-0.5">
                      {rows[rowName].sort((a: any, b: any) => a.seat.column - b.seat.column).map((es: any) => {
                        const isAvailable = es.status === 'AVAILABLE';
                        const isMyHold = es.status === 'HELD' && es.heldByUserId === userId;
                        const isOtherHeld = es.status === 'HELD' && es.heldByUserId !== userId;
                        const pal = catPalette[es.seat.categoryId] || palette[0];
                        const price = event.prices.find((p: any) => p.categoryId === es.seat.categoryId)?.price || 0;
                        const canInteract = isBookingRole && (isAvailable || isMyHold);

                        return (
                          <button
                            key={es.id}
                            disabled={!canInteract || holding}
                            onClick={() => handleSeatClick(es)}
                            title={
                              isMyHold
                                ? `Row ${es.seat.row}, Seat ${es.seat.column} — ${es.seat.category.name} — $${price} — YOUR HOLD (click to deselect)`
                                : `Row ${es.seat.row}, Seat ${es.seat.column} — ${es.seat.category.name} — $${price} — ${es.status}`
                            }
                            className={`w-[13px] h-[13px] rounded-[2px] transition-all duration-150 ${
                              isMyHold
                                ? 'bg-purple-500 border-2 border-purple-300 shadow-[0_0_6px_rgba(168,85,247,0.8)] scale-115 cursor-pointer hover:bg-red-500 hover:border-red-300'
                                : isAvailable && isBookingRole
                                  ? `${pal.bg} border ${pal.border} hover:scale-125 hover:brightness-150 cursor-pointer`
                                  : isOtherHeld
                                    ? 'bg-orange-500/25 border border-orange-500/30 cursor-not-allowed opacity-50'
                                    : 'bg-slate-700/60 border border-slate-700 cursor-not-allowed opacity-25'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <span className="w-6 text-slate-600 text-[10px] text-left pl-1 font-mono">{rowName}</span>
                  </div>
                ))}
              </div>

              {/* Legend */}
              <div className="mt-8 pt-5 border-t border-slate-800">
                <div className="flex flex-wrap gap-x-6 gap-y-2 justify-center mb-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <div className="w-3 h-3 rounded-sm bg-purple-500 border-2 border-purple-300"></div>
                    Your Selection <span className="text-slate-600">(click to deselect)</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <div className="w-3 h-3 rounded-sm bg-orange-500/25 border border-orange-500/30"></div>
                    Held by Others
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <div className="w-3 h-3 rounded-sm bg-slate-700/60 border border-slate-700 opacity-25"></div>
                    Booked
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center">
                  {event.prices.map((p: any, i: number) => (
                    <div key={p.id} className="flex items-center gap-1.5 text-xs text-slate-400">
                      <div className={`w-3 h-3 rounded-sm border ${palette[i % palette.length].border} ${palette[i % palette.length].bg}`}></div>
                      {p.category?.name} — ${p.price}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel */}
          <div className="flex flex-col gap-4 w-full xl:w-80 shrink-0">

            {/* Checkout */}
            {isBookingRole && myHeldSeats.length > 0 && !confirmedQR && (
              <div className="glass p-5 rounded-2xl border border-purple-500/50">
                <h2 className="text-base font-bold mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></span>
                    Selection ({myHeldSeats.length} seat{myHeldSeats.length > 1 ? 's' : ''})
                  </span>
                  {holdCountdown !== null && (
                    <span className={`text-xs font-mono px-2 py-1 rounded-lg ${urgentTimer ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/10 text-amber-400'}`}>
                      ⏱ {fmt(holdCountdown)}
                    </span>
                  )}
                </h2>
                <div className="flex flex-col gap-1.5 mb-4">
                  {myHeldSeats.map((es: any) => {
                    const price = event.prices.find((p: any) => p.categoryId === es.seat.categoryId)?.price || 0;
                    const pal = catPalette[es.seat.categoryId] || palette[0];
                    return (
                      <div key={es.id} className="flex justify-between items-center text-sm bg-slate-800/60 px-3 py-2 rounded-lg group">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-sm ${pal.solid}`}></div>
                          <span>Row {es.seat.row}, Seat {es.seat.column}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 text-xs">{es.seat.category.name}</span>
                          <span className="font-bold text-green-400">${price}</span>
                          <button
                            onClick={() => handleSeatClick(es)}
                            className="text-slate-600 hover:text-red-400 text-xs transition-colors ml-1"
                            title="Deselect this seat"
                          >✕</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between items-center font-bold text-lg mb-4 pt-3 border-t border-slate-700">
                  <span>Total</span>
                  <span className="text-green-400">${totalPrice}</span>
                </div>
                <button
                  onClick={completeCheckout}
                  disabled={booking}
                  className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold py-3.5 rounded-xl hover:shadow-[0_0_20px_rgba(139,92,246,0.4)] hover:-translate-y-0.5 transition-all disabled:opacity-60 text-sm"
                >
                  {booking ? 'Processing...' : '🎟️ Confirm & Book'}
                </button>
                <p className="text-xs text-slate-500 text-center mt-2">Tap a selected seat (purple) to deselect it</p>
              </div>
            )}

            {/* Pricing */}
            <div className="glass p-5 rounded-2xl border border-slate-700/50">
              <h3 className="font-bold mb-3 text-sm">Seat Availability</h3>
              <div className="flex flex-col gap-3">
                {Object.entries(catStats).map(([catId, stat]) => {
                  const pal = catPalette[catId] || palette[0];
                  const pct = stat.total > 0 ? (stat.available / stat.total) * 100 : 0;
                  return (
                    <div key={catId}>
                      <div className="flex justify-between items-center text-sm mb-1">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-sm ${pal.solid}`}></div>
                          <span className="text-slate-300">{stat.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500">{stat.available} left</span>
                          <span className={`font-bold ${pal.text}`}>${stat.price}</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${pal.solid}`} style={{ width: `${Math.max(pct, 2)}%` }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {!userId && (
                <Link href={`/login?redirect=/events/${eventId}`} className="mt-4 block w-full text-center bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors">
                  Log In to Book
                </Link>
              )}
            </div>

            {/* Waitlist */}
            {userId && isBookingRole && (
              <div className="glass p-5 rounded-2xl border border-slate-700/50">
                <h3 className="font-bold mb-1 text-sm">📋 Join Waitlist</h3>
                <p className="text-xs text-slate-400 mb-3">For sold-out categories. Auto-assigned when a seat opens.</p>
                <select
                  value={selectedWaitlistCat}
                  onChange={e => setSelectedWaitlistCat(e.target.value)}
                  className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm mb-2 outline-none focus:border-blue-500"
                >
                  <option value="">Select category...</option>
                  {event.prices.map((p: any) => {
                    const stat = catStats[p.categoryId];
                    return (
                      <option key={p.categoryId} value={p.categoryId}>
                        {p.category?.name} — ${p.price} {stat?.available === 0 ? '(Sold Out)' : `(${stat?.available} left)`}
                      </option>
                    );
                  })}
                </select>
                {waitlistMsg && (
                  <p className={`text-xs mb-2 ${waitlistType === 'success' ? 'text-green-400' : 'text-red-400'}`}>{waitlistMsg}</p>
                )}
                <button onClick={joinWaitlist} className="w-full bg-slate-700 hover:bg-slate-600 text-white text-sm py-2.5 rounded-xl transition-colors font-semibold">
                  Join Waitlist
                </button>
              </div>
            )}

            {/* Info */}
            <div className="glass p-4 rounded-2xl border border-slate-700/50 text-xs text-slate-500 space-y-1.5">
              <p>⏱️ Seats held for <strong className="text-slate-300">10 minutes</strong> — auto-released if not booked.</p>
              <p>🖱️ Click a <strong className="text-purple-400">purple seat</strong> again to deselect it.</p>
              <p>🔒 Race conditions prevented — only one person can hold any seat at a time.</p>
              <p>📋 Waitlisted users are offered seats the moment a booking is cancelled.</p>
              <p>🔄 Map refreshes every 5 seconds.</p>
            </div>
          </div>
        </div>
      </div>
      {/* Fixed toast — never causes layout shift */}
      {message && (
        <div
          style={{ animation: 'slideInRight 0.25s ease-out' }}
          className={`fixed bottom-6 right-6 z-[9999] flex items-start gap-3 px-5 py-4 rounded-2xl shadow-2xl text-sm font-medium border max-w-sm pointer-events-none ${
            message.type === 'success' ? 'bg-slate-900 border-green-500/40 text-green-400' :
            message.type === 'error'   ? 'bg-slate-900 border-red-500/40 text-red-400' :
            message.type === 'warn'    ? 'bg-slate-900 border-amber-500/40 text-amber-400' :
                                         'bg-slate-900 border-blue-500/40 text-blue-400'
          }`}
        >
          <span className="text-base leading-none mt-0.5">
            {message.type === 'success' ? '✓' :
             message.type === 'error'   ? '✕' :
             message.type === 'warn'    ? '⚠' : 'ℹ'}
          </span>
          <span>{message.text}</span>
        </div>
      )}

      <style>{`
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(40px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
