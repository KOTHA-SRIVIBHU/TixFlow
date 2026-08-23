import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import QRCode from 'qrcode';

export async function POST(req: Request) {
  try {
    const { userId, eventId } = await req.json();

    if (!userId || !eventId) {
      return NextResponse.json({ error: 'userId and eventId required' }, { status: 400 });
    }

    // Find seats currently held by this user for this event (not expired)
    const heldSeats = await prisma.eventSeat.findMany({
      where: {
        eventId,
        heldByUserId: userId,
        status: 'HELD',
        holdExpiresAt: { gt: new Date() }
      },
      include: {
        seat: { include: { category: true } }
      }
    });

    if (heldSeats.length === 0) {
      return NextResponse.json({ error: 'No active seat holds found. Holds may have expired.' }, { status: 400 });
    }

    // Calculate total: for each seat, look up the event price for that category
    const prices = await prisma.eventSeatCategoryPrice.findMany({
      where: { eventId }
    });
    const priceMap: Record<string, number> = {};
    prices.forEach(p => { priceMap[p.categoryId] = p.price; });

    let totalAmount = 0;
    for (const es of heldSeats) {
      totalAmount += priceMap[es.seat.categoryId] || 0;
    }

    // Generate unique booking reference and QR code
    const bookingRef = `TF-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    const qrCodeUrl = await QRCode.toDataURL(bookingRef);

    // Create booking in a transaction
    const booking = await prisma.$transaction(async (tx) => {
      const newBooking = await tx.booking.create({
        data: { userId, eventId, totalAmount, qrCodeUrl, status: 'CONFIRMED' }
      });

      // Mark seats as BOOKED
      await tx.eventSeat.updateMany({
        where: { id: { in: heldSeats.map(s => s.id) } },
        data: { status: 'BOOKED', holdExpiresAt: null }
      });

      // Create BookingSeat records
      await tx.bookingSeat.createMany({
        data: heldSeats.map(s => ({ bookingId: newBooking.id, eventSeatId: s.id }))
      });

      return newBooking;
    });

    console.log(`[EMAIL] Booking ${bookingRef} confirmed for user ${userId}`);

    return NextResponse.json({ success: true, booking, bookingRef });
  } catch (error) {
    console.error('Booking error:', error);
    return NextResponse.json({ error: 'Booking failed. Please try again.' }, { status: 500 });
  }
}
