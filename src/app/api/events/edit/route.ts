import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PUT(req: Request) {
  try {
    const { eventId, title, description, date, time, venueName, location, prices } = await req.json();

    if (!eventId) {
      return NextResponse.json({ error: 'eventId required' }, { status: 400 });
    }

    const existingEvent = await prisma.event.findUnique({ where: { id: eventId } });
    if (!existingEvent) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      // Update event
      await tx.event.update({
        where: { id: eventId },
        data: {
          ...(title ? { title } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(date ? { date: new Date(date) } : {}),
          ...(time ? { time } : {})
        }
      });

      // Update venue if needed
      if (venueName || location) {
        await tx.venue.update({
          where: { id: existingEvent.venueId },
          data: {
            ...(venueName ? { name: venueName } : {}),
            ...(location ? { location } : {})
          }
        });
      }

      // Update prices
      if (prices && Array.isArray(prices)) {
        for (const p of prices) {
          if (p.categoryId && p.price !== undefined) {
            await tx.eventSeatCategoryPrice.updateMany({
              where: { eventId, categoryId: p.categoryId },
              data: { price: parseFloat(String(p.price)) }
            });
          }
        }
      }
    });

    const updated = await prisma.event.findUnique({
      where: { id: eventId },
      include: { venue: true, prices: { include: { category: true } } }
    });

    return NextResponse.json({ success: true, event: updated });
  } catch (error) {
    console.error('Edit event error:', error);
    return NextResponse.json({ error: 'Failed to update event' }, { status: 500 });
  }
}
