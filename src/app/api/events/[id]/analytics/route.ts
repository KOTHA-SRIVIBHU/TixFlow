import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET /api/events/[id]/analytics — organiser revenue + booking analytics
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  try {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        venue: true,
        prices: { include: { category: true } },
        seats: { select: { status: true, seat: { select: { categoryId: true } } } }
      }
    });
    if (!event) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const bookings = await prisma.booking.findMany({
      where: { eventId, status: 'CONFIRMED' },
      include: {
        user: { select: { email: true } },
        seats: { include: { eventSeat: { include: { seat: { include: { category: true } } } } } }
      },
      orderBy: { createdAt: 'desc' }
    });

    const totalRevenue = bookings.reduce((s, b) => s + b.totalAmount, 0);
    const totalSeats = event.seats.length;
    const bookedSeats = event.seats.filter(s => s.status === 'BOOKED').length;
    const heldSeats = event.seats.filter(s => s.status === 'HELD').length;
    const availableSeats = event.seats.filter(s => s.status === 'AVAILABLE').length;

    // Revenue by category
    const revenueByCategory: Record<string, { name: string; booked: number; revenue: number }> = {};
    for (const b of bookings) {
      for (const bs of b.seats) {
        const cat = bs.eventSeat.seat.category;
        const price = event.prices.find(p => p.categoryId === cat.id)?.price || 0;
        if (!revenueByCategory[cat.id]) revenueByCategory[cat.id] = { name: cat.name, booked: 0, revenue: 0 };
        revenueByCategory[cat.id].booked++;
        revenueByCategory[cat.id].revenue += price;
      }
    }

    const waitlistCount = await prisma.waitlist.count({
      where: { eventId, status: { in: ['WAITING', 'OFFERED'] } }
    });

    return NextResponse.json({
      event: { id: event.id, title: event.title, date: event.date, time: event.time, venue: event.venue },
      stats: { totalSeats, bookedSeats, heldSeats, availableSeats, totalRevenue, totalBookings: bookings.length, waitlistCount },
      revenueByCategory: Object.values(revenueByCategory),
      recentBookings: bookings.slice(0, 10).map(b => ({
        id: b.id,
        userEmail: b.user.email,
        amount: b.totalAmount,
        seats: b.seats.length,
        createdAt: b.createdAt
      }))
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Failed to load analytics' }, { status: 500 });
  }
}
