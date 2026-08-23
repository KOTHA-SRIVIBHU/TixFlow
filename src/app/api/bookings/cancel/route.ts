import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { bookingId } = await req.json();

    if (!bookingId) {
      return NextResponse.json({ error: 'bookingId required' }, { status: 400 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        seats: {
          include: {
            eventSeat: {
              include: { seat: { include: { category: true } } }
            }
          }
        }
      }
    });

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    if (booking.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Booking already cancelled' }, { status: 400 });
    }

    // Cancel booking and release seats atomically
    await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED' }
      });

      await tx.eventSeat.updateMany({
        where: { id: { in: booking.seats.map(s => s.eventSeatId) } },
        data: { status: 'AVAILABLE', heldByUserId: null, holdExpiresAt: null }
      });
    });

    // After releasing, process waitlist for each released seat's category
    const processedCategories = new Set<string>();
    for (const bSeat of booking.seats) {
      const categoryId = bSeat.eventSeat.seat.categoryId;
      const eventId = booking.eventId;
      const key = `${eventId}:${categoryId}`;

      if (processedCategories.has(key)) continue;
      processedCategories.add(key);

      const nextInLine = await prisma.waitlist.findFirst({
        where: { eventId, categoryId, status: 'WAITING' },
        orderBy: { createdAt: 'asc' }
      });

      if (nextInLine) {
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 2);

        await prisma.waitlist.update({
          where: { id: nextInLine.id },
          data: { status: 'OFFERED', offeredAt: new Date(), expiresAt }
        });

        console.log(`[WAITLIST] Seat offered to user ${nextInLine.userId} - expires at ${expiresAt.toISOString()}`);
      }
    }

    return NextResponse.json({ success: true, message: 'Booking cancelled and waitlist processed.' });
  } catch (error) {
    console.error('Cancel error:', error);
    return NextResponse.json({ error: 'Cancellation failed' }, { status: 500 });
  }
}
