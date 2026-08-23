import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const events = await prisma.event.findMany({
      include: {
        venue: true,
        prices: { include: { category: true } },
        seats: { select: { status: true } }
      },
      orderBy: { date: 'asc' }
    });

    const enriched = events.map(e => {
      const total = e.seats.length;
      const available = e.seats.filter(s => s.status === 'AVAILABLE').length;
      let badge = 'Available';
      if (total > 0 && available === 0) badge = 'Sold Out';
      else if (total > 0 && available <= Math.ceil(total * 0.3)) badge = 'Selling Fast';

      const { seats, ...rest } = e;
      return { ...rest, totalSeats: total, availableSeats: available, badge };
    });

    return NextResponse.json(enriched);
  } catch (error) {
    console.error('Events fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch events' }, { status: 500 });
  }
}
