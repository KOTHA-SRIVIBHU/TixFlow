'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem('token'));
  }, []);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden bg-slate-950">
      <div className="hero-glow"></div>

      <nav className="glass sticky top-0 z-50 px-6 py-4 flex justify-between items-center">
        <span className="font-bold text-xl">Tix<span className="text-blue-500">Flow</span></span>
        <div className="flex gap-4 items-center">
          <Link href="/events" className="text-sm text-slate-300 hover:text-white transition-colors">Events</Link>
          <Link href="/venues" className="text-sm text-slate-300 hover:text-white transition-colors">Venues</Link>
          {isLoggedIn ? (
            <Link href="/dashboard" className="text-sm bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-2 rounded-full hover:shadow-[0_0_15px_rgba(139,92,246,0.5)] transition-all">Dashboard</Link>
          ) : (
            <>
              <Link href="/login" className="text-sm text-slate-300 hover:text-white transition-colors">Log In</Link>
              <Link href="/register" className="text-sm bg-white text-slate-900 px-4 py-2 rounded-full hover:bg-slate-200 transition-all">Sign Up</Link>
            </>
          )}
        </div>
      </nav>

      <main className="flex-1 flex flex-col items-center justify-center text-center px-6 relative z-10">
        <div className="animate-fade-in-up">
          <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold px-4 py-2 rounded-full mb-6">
            <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></span>
            Real-time Seat Booking Platform
          </div>
          <h1 className="text-6xl md:text-7xl font-black mb-6 bg-gradient-to-br from-white via-slate-300 to-slate-600 bg-clip-text text-transparent leading-tight">
            Book your seats.<br />Before they're gone.
          </h1>
          <p className="text-slate-400 text-lg max-w-xl mb-10">
            Live seat maps with real-time availability. 10-minute seat holds. Auto waitlist assignment. QR code tickets.
          </p>
          <div className="flex gap-4 flex-wrap justify-center">
            <Link href="/events" className="bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold px-8 py-4 rounded-full hover:shadow-[0_0_30px_rgba(139,92,246,0.4)] hover:-translate-y-1 transition-all text-lg">
              Browse Events →
            </Link>
            {!isLoggedIn && (
              <Link href="/register" className="border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 font-bold px-8 py-4 rounded-full transition-all text-lg">
                Create Account
              </Link>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full mt-20">
          {[{
            icon: '🎯', title: 'Real-Time Seat Map', desc: 'Visual seat grid updates every 5 seconds. See exactly what\'s available vs held vs booked.'
          }, {
            icon: '⏱️', title: '10-Min Hold Protection', desc: 'Seats are locked to you for 10 minutes. Abandoned holds auto-release so others can book.'
          }, {
            icon: '📋', title: 'Smart Waitlist', desc: 'Sold out? Join the queue. When a booking cancels, you get automatic priority access.'
          }].map(f => (
            <div key={f.title} className="glass p-6 rounded-2xl text-left hover:border-blue-500/30 transition-all">
              <div className="text-3xl mb-3">{f.icon}</div>
              <h3 className="font-bold mb-2">{f.title}</h3>
              <p className="text-slate-400 text-sm">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
